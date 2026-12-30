/**
 * What a computer learned from playing against itself, for games where everything lies open: a
 * small net that tells from a position how likely every player is to win.
 *
 * It is told what stands where, one row of numbers for each. Their sum changes only by what a move
 * changes, so it is carried along from position to position and never added up again.
 *
 * No React, and nothing about any one game. Plain loops over plain arrays: phones run this without
 * compiling it, and every call or object inside such a loop would be felt.
 */

/** Two characters hold one number: how many characters there are, and the first of them */
const SIGNS = 91;
const FIRST_SIGN = 35;
const HALF = (SIGNS * SIGNS - 1) / 2;

/** Neurons between the sums and the players */
const WIDTH = 8;

/** One layer as text: the largest number in it, then two characters for each number */
export interface Layer {
  most: number;
  text: string;
}

/** Quotes and backslashes would each need a backslash, so two signs from past the ends stand in */
const signOf = (code: number) => (code === 33 ? 39 : code === 126 ? 92 : code) - FIRST_SIGN;

export function readLayer({ most, text }: Layer): number[] {
  const numbers: number[] = [];
  for (let i = 0; i < text.length; i += 2) {
    const value = signOf(text.charCodeAt(i)) * SIGNS + signOf(text.charCodeAt(i + 1));
    numbers.push(((value - HALF) / HALF) * most);
  }
  return numbers;
}

/** As it is written down in a game's learned.ts */
export interface LearnedNet {
  /** For everything there is to see, what it adds to the sums; the start of the sums comes last */
  sights: Layer;
  /** For every sum, and then every number told besides, what it adds; the start comes last */
  second: Layer;
  /** From there to the players; the start comes last */
  last: Layer;
  sums: number;
}

export interface Net {
  /** A row for everything there is to see */
  rows: number[][];
  /** Where the sums begin */
  start: number[];
  second: number[];
  secondStart: number[];
  last: number[];
  lastStart: number[];
}

export function readNet({ sights, second, last, sums }: LearnedNet): Net {
  const all = readLayer(sights);
  const rows: number[][] = [];
  for (let at = 0; at < all.length; at += sums) rows.push(all.slice(at, at + sums));
  const [two, three] = [readLayer(second), readLayer(last)];
  const players = three.length / (WIDTH + 1);
  return {
    rows,
    start: rows.pop()!,
    second: two.slice(0, -WIDTH),
    secondStart: two.slice(-WIDTH),
    last: three.slice(0, -players),
    lastStart: three.slice(-players),
  };
}

/**
 * How likely every player is to win, from 0 to 1.
 *
 * `more` is one more row that belongs to the sums only for now, such as whose turn it is; `told`
 * are the numbers told besides. The layer between is always eight wide and each of the eight has a
 * name of its own, which makes it several times as fast as a list of them.
 */
export function foresee(net: Net, sums: number[], more: number[], told: number[]): number[] {
  const { second, last, lastStart } = net;
  let [a, b, c, d, e, f, g, h] = net.secondStart;
  const count = sums.length;
  for (let i = 0, at = 0; i < count; i++, at += WIDTH) {
    const value = sums[i] + more[i];
    if (value <= 0) continue;
    a += value * second[at];
    b += value * second[at + 1];
    c += value * second[at + 2];
    d += value * second[at + 3];
    e += value * second[at + 4];
    f += value * second[at + 5];
    g += value * second[at + 6];
    h += value * second[at + 7];
  }
  for (let i = 0, at = count * WIDTH; i < told.length; i++, at += WIDTH) {
    const value = told[i];
    a += value * second[at];
    b += value * second[at + 1];
    c += value * second[at + 2];
    d += value * second[at + 3];
    e += value * second[at + 4];
    f += value * second[at + 5];
    g += value * second[at + 6];
    h += value * second[at + 7];
  }
  const players = lastStart.length;
  const chances = lastStart.slice();
  const between = [a, b, c, d, e, f, g, h];
  for (let j = 0, at = 0; j < WIDTH; j++, at += players) {
    const value = between[j];
    if (value <= 0) continue;
    for (let p = 0; p < players; p++) chances[p] += value * last[at + p];
  }
  let sum = 0;
  for (let p = 0; p < players; p++) {
    chances[p] = Math.exp(chances[p]);
    sum += chances[p];
  }
  for (let p = 0; p < players; p++) chances[p] /= sum;
  return chances;
}

/** Adds a row to the sums; both are a multiple of four long */
export function add(sums: number[], row: number[]): void {
  for (let i = 0; i < sums.length; i += 4) {
    sums[i] += row[i];
    sums[i + 1] += row[i + 1];
    sums[i + 2] += row[i + 2];
    sums[i + 3] += row[i + 3];
  }
}
