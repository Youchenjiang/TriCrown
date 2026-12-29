/** What the master learned from its games against itself */

export interface Learned {
  neurons: number;
  /** Rows of `neurons` + 1 numbers, one for each piece on each point */
  pieces: number[];
  bias: number[];
  /** By stage of the game and whose turn it is */
  last: number[];
  lastBias: number[];
  /** Which stage it is with so many pieces on the board */
  stages: number[];
  /** A neuron cannot say more than this */
  most: number;
  /** Results are divided by 2 this many times */
  shift: number;
}

export function learnedFor(_sides: number): Learned {
  throw new Error('nothing learned yet');
}
