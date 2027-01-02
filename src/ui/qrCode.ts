/**
 * Draws a QR code: text in, rows of dark and light squares out. Follows ISO/IEC 18004, as far as
 * the link of a room needs it: plain text of up to 106 characters, and 15% of it may be unreadable.
 */

/** For each size: groups of characters, and how many carry text and how many repair it in each */
const SIZES = [
  { blocks: 1, data: 16, repair: 10 },
  { blocks: 1, data: 28, repair: 16 },
  { blocks: 1, data: 44, repair: 26 },
  { blocks: 2, data: 32, repair: 18 },
  { blocks: 2, data: 43, repair: 24 },
  { blocks: 4, data: 27, repair: 16 },
];
/** Of the sixteen bits that say how to read the rest: this much repair (M) */
const LEVEL = 0b00;

/** Sums in the numbers of 8 bits that the repair characters are made with */
const POWERS: number[] = [];
const LOGS: number[] = [];
for (let i = 0, x = 1; i < 255; i++) {
  POWERS[i] = x;
  LOGS[x] = i;
  x = x << 1 > 255 ? (x << 1) ^ 0x11d : x << 1;
}
const times = (a: number, b: number) =>
  a === 0 || b === 0 ? 0 : POWERS[(LOGS[a] + LOGS[b]) % 255];

function repairFor(data: number[], count: number): number[] {
  let divisor = [1];
  for (let i = 0; i < count; i++) {
    divisor = [...divisor, 0].map((x, at) => x ^ times(divisor[at - 1] ?? 0, POWERS[i]));
  }
  const rest = [...data, ...Array<number>(count).fill(0)];
  data.forEach((_, i) => {
    const first = rest[i];
    divisor.forEach((x, at) => (rest[i + at] ^= times(x, first)));
  });
  return rest.slice(data.length);
}

const toBits = (value: number, length: number) =>
  Array.from({ length }, (_, i) => (value >> (length - 1 - i)) & 1);

/** All characters in the order they are drawn, as bits */
function toStream(text: string, { blocks, data, repair }: (typeof SIZES)[number]): number[] {
  const room = blocks * data;
  const bits = [0, 1, 0, 0, ...toBits(text.length, 8)];
  for (const char of text) bits.push(...toBits(char.charCodeAt(0), 8));
  bits.push(0, 0, 0, 0);
  const bytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; bytes.length < room; i++) bytes.push(i % 2 === 0 ? 0xec : 0x11);

  const groups = Array.from({ length: blocks }, (_, i) => bytes.slice(i * data, (i + 1) * data));
  const repairs = groups.map(group => repairFor(group, repair));
  const inTurn = (all: number[][]) => all[0].flatMap((_, i) => all.map(one => one[i]));
  return [...inTurn(groups), ...inTurn(repairs)].flatMap(byte => toBits(byte, 8));
}

/** The patterns that break up large areas; the one that is easiest to read is used */
const MASKS: ((row: number, column: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  r => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** How hard it is to read, by the four rules of the standard */
function toughness(code: boolean[][]): number {
  const size = code.length;
  const columns = code.map((_, c) => code.map(row => row[c]));
  let points = 0;
  for (const line of [...code, ...columns]) {
    const text = line.map(Number).join('');
    for (const run of text.match(/0{5,}|1{5,}/g) ?? []) points += run.length - 2;
    // What looks like a corner where there is none
    points += 40 * (text.match(/(?=10111010000|00001011101)/g) ?? []).length;
  }
  for (let r = 1; r < size; r++) {
    for (let c = 1; c < size; c++) {
      const dark = code[r][c];
      if (code[r - 1][c] === dark && code[r][c - 1] === dark && code[r - 1][c - 1] === dark) {
        points += 3;
      }
    }
  }
  const share = code.flat().filter(Boolean).length / (size * size);
  return points + 10 * Math.floor(Math.abs(share - 0.5) * 20);
}

/** Rows of squares, true where dark; null when the text does not fit. Plain ASCII only. */
export function toQrCode(text: string): boolean[][] | null {
  const index = SIZES.findIndex(({ blocks, data }) => text.length + 2 <= blocks * data);
  if (index < 0 || !/^[\x20-\x7e]*$/.test(text)) return null;
  const size = 21 + 4 * index;
  /** Null where the text goes */
  const frame: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array<boolean | null>(size).fill(null)
  );

  const rings = (row: number, column: number, reach: number, light: number) => {
    for (let r = -reach; r <= reach; r++) {
      for (let c = -reach; c <= reach; c++) {
        const ring = Math.max(Math.abs(r), Math.abs(c));
        const line = frame[row + r];
        if (line && column + c >= 0 && column + c < size) {
          line[column + c] = ring !== light && ring !== 4;
        }
      }
    }
  };
  for (let i = 8; i < size - 8; i++) frame[6][i] = frame[i][6] = i % 2 === 0;
  // The three corners, with the light edge around them, and the small mark in the fourth
  rings(3, 3, 4, 2);
  rings(3, size - 4, 4, 2);
  rings(size - 4, 3, 4, 2);
  if (index > 0) rings(size - 7, size - 7, 2, 1);

  /** Which pattern is used, twice, so that it can be read when one is hidden */
  const writeFormat = (code: (boolean | null)[][], mask: number) => {
    const value = (LEVEL << 3) | mask;
    let rest = value << 10;
    for (let i = 14; i >= 10; i--) if (rest & (1 << i)) rest ^= 0x537 << (i - 10);
    const bits = toBits(((value << 10) | rest) ^ 0x5412, 15).map(Boolean);
    const near = [0, 1, 2, 3, 4, 5, 7, 8];
    bits.forEach((bit, i) => {
      if (i < 8) code[8][near[i]] = bit;
      else code[near[14 - i]][8] = bit;
      if (i < 7) code[size - 1 - i][8] = bit;
      else code[8][size - 15 + i] = bit;
    });
    code[size - 8][8] = true;
  };
  writeFormat(frame, 0); // Keeps the place

  // Up and down in columns of two, from the right; the column with the dotted line is left out
  const stream = toStream(text, SIZES[index]);
  const places: [number, number][] = [];
  for (let right = size - 1, isUp = true; right > 0; right -= right === 8 ? 3 : 2, isUp = !isUp) {
    for (let i = 0; i < size; i++) {
      const row = isUp ? size - 1 - i : i;
      for (const column of [right, right - 1]) {
        if (frame[row][column] === null) places.push([row, column]);
      }
    }
  }

  let best: boolean[][] = [];
  let least = Infinity;
  MASKS.forEach((isTurned, mask) => {
    const code = frame.map(row => [...row]);
    places.forEach(([row, column], i) => {
      code[row][column] = (stream[i] === 1) !== isTurned(row, column);
    });
    writeFormat(code, mask);
    const points = toughness(code as boolean[][]);
    if (points < least) [best, least] = [code as boolean[][], points];
  });
  return best;
}
