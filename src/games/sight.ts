/**
 * Small nets that some computers learned by playing against themselves: how to read one from the
 * text it is kept in, and how to ask it. Phones run this without a compiler, so nothing is
 * worked out twice that can be kept.
 */

/** A net as it is written down: whole numbers from -127 to 127, one letter pair each */
export interface WrittenNet {
  inputs: number;
  /** Neurons of the first and the second layer, and answers */
  sizes: [number, number, number];
  /** What 127 stands for: in every row of the first layer, then in the others */
  scales: string;
  weights: string;
}

export interface Net {
  sizes: [number, number, number];
  first: Float32Array;
  firstBias: Float32Array;
  second: Float32Array;
  secondBias: Float32Array;
  third: Float32Array;
  thirdBias: Float32Array;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 without the padding; not every phone has it built in */
function toBytes(text: string): Uint8Array {
  const values = new Uint8Array(128);
  for (let i = 0; i < LETTERS.length; i++) values[LETTERS.charCodeAt(i)] = i;
  const bytes = new Uint8Array(Math.floor((text.length * 3) / 4));
  let at = 0;
  for (let i = 0; i < text.length; i += 4) {
    const group =
      (values[text.charCodeAt(i)] << 18) |
      (values[text.charCodeAt(i + 1)] << 12) |
      ((i + 2 < text.length ? values[text.charCodeAt(i + 2)] : 0) << 6) |
      (i + 3 < text.length ? values[text.charCodeAt(i + 3)] : 0);
    bytes[at++] = group >> 16;
    bytes[at++] = (group >> 8) & 255;
    bytes[at++] = group & 255;
  }
  return bytes;
}

export function readNet({ inputs, sizes, scales, weights }: WrittenNet): Net {
  const [one, two, three] = sizes;
  const bytes = new Int8Array(toBytes(weights).buffer);
  const factors = scales.split(' ').map(scale => Number(scale) / 127);
  let at = 0;
  let row = 0;
  const take = (rows: number, width: number) => {
    const layer = new Float32Array(rows * width);
    for (let i = 0; i < layer.length; i += width) {
      const factor = factors[row++];
      if (factor === 0) at += width;
      else for (let j = 0; j < width; j++) layer[i + j] = bytes[at++] * factor;
    }
    return layer;
  };
  return {
    sizes,
    first: take(inputs, one),
    firstBias: take(1, one),
    second: take(one, two),
    secondBias: take(1, two),
    third: take(two, three),
    thirdBias: take(1, three),
  };
}

/**
 * Adds one row of a layer, so many times over. Every thought goes through here, and phones run it
 * without a compiler: four at a time takes them much less long. Layers are as wide as that allows.
 */
function addRow(row: number, layer: Float32Array, times: number, sums: Float32Array): void {
  const width = sums.length;
  for (let j = 0, at = row * width; j < width; j += 4, at += 4) {
    sums[j] += times * layer[at];
    sums[j + 1] += times * layer[at + 1];
    sums[j + 2] += times * layer[at + 2];
    sums[j + 3] += times * layer[at + 3];
  }
}

let secondSums = new Float32Array(0);

/** The answers as chances that add up to 1, once the first layer has gathered all there is */
function answer(net: Net, sums: Float32Array): number[] {
  const [one, two, three] = net.sizes;
  const { second, secondBias, third, thirdBias } = net;
  if (secondSums.length !== two) secondSums = new Float32Array(two);
  const middle = secondSums;
  middle.set(secondBias);
  for (let i = 0; i < one; i++) {
    const value = sums[i];
    if (value > 0) addRow(i, second, value, middle);
  }
  const out: number[] = [];
  let most = -Infinity;
  for (let j = 0; j < three; j++) {
    let sum = thirdBias[j];
    for (let i = 0; i < two; i++) if (middle[i] > 0) sum += middle[i] * third[i * three + j];
    out.push(sum);
    if (sum > most) most = sum;
  }
  let total = 0;
  for (let j = 0; j < three; j++) total += out[j] = Math.exp(out[j] - most);
  for (let j = 0; j < three; j++) out[j] /= total;
  return out;
}

/**
 * What is seen of a position, for a net to answer to. Most positions that are asked about differ
 * little from one that is known, so only the difference is worked out.
 */
export class Sight {
  /** How much there is of every input, and which of them there are */
  private seen: Float32Array;
  private inputs: Int32Array;
  private total = 0;
  private known: Float32Array;
  private knownInputs: Int32Array;
  private knownTotal = 0;
  /** What the first layer gathers from the known position */
  private readonly knownSums: Float32Array;
  private readonly sums: Float32Array;

  constructor(
    private readonly net: Net,
    inputs: number
  ) {
    this.seen = new Float32Array(inputs);
    this.known = new Float32Array(inputs);
    this.inputs = new Int32Array(inputs);
    this.knownInputs = new Int32Array(inputs);
    this.knownSums = new Float32Array(net.firstBias);
    this.sums = new Float32Array(net.firstBias);
  }

  /** Look at another position */
  begin(): void {
    for (let i = 0; i < this.total; i++) this.seen[this.inputs[i]] = 0;
    this.total = 0;
  }

  /** There is so much more of this; never less than nothing */
  add(input: number, amount: number): void {
    if (this.seen[input] === 0) this.inputs[this.total++] = input;
    this.seen[input] += amount;
  }

  /** There is this much of it, unless more was seen */
  raise(input: number, amount: number): void {
    if (this.seen[input] === 0) this.inputs[this.total++] = input;
    if (amount > this.seen[input]) this.seen[input] = amount;
  }

  private gather(): void {
    const { sums, seen, known, inputs, knownInputs } = this;
    const { first } = this.net;
    sums.set(this.knownSums);
    for (let i = 0; i < this.total; i++) {
      const input = inputs[i];
      if (seen[input] !== known[input]) addRow(input, first, seen[input] - known[input], sums);
    }
    for (let i = 0; i < this.knownTotal; i++) {
      const input = knownInputs[i];
      if (seen[input] === 0) addRow(input, first, -known[input], sums);
    }
  }

  /** Tell the next ones by this one */
  remember(): void {
    this.gather();
    this.knownSums.set(this.sums);
    [this.known, this.seen] = [this.seen, this.known];
    [this.knownInputs, this.inputs] = [this.inputs, this.knownInputs];
    [this.knownTotal, this.total] = [this.total, this.knownTotal];
  }

  /** The chances the net sees in it */
  answer(): number[] {
    this.gather();
    return answer(this.net, this.sums);
  }
}
