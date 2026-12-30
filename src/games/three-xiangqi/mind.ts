/**
 * How good a position is, as the master learned it from games against itself: a small net that
 * sees which piece of whom stands where. learned.ts holds what it learned.
 *
 * What the first neurons make of all the pieces is a plain sum, so a move only adds and takes away
 * what changed. Everything is a whole number, which is what phones are quickest with.
 */

import { EMPTY, SOLDIER, homeOf, kindOf, ownerOf } from './engine';
import { SIDE_POINTS } from './geometry';
import { Learned, MOST, SHIFT, learnedFor } from './learned';

/** A soldier counts as another kind for every side it can have set out from */
const PLAIN_KINDS = SOLDIER;
/** Room for the sums after every move played ahead, and for a look aside */
const LOOKS = 64;

export class Mind {
  /** For every piece on every point, where its row in the learned numbers begins */
  private readonly rows: number[][];
  private readonly sums: number[];
  /** Neurons, and after them the plain worth */
  private readonly width: number;

  constructor(
    private readonly learned: Learned,
    sides: number,
    me: number
  ) {
    const kinds = PLAIN_KINDS + sides;
    const points = sides * SIDE_POINTS;
    this.width = learned.neurons + 1;
    this.sums = new Array(LOOKS * this.width).fill(0);
    const from = (side: number) => (side - me + sides) % sides;
    this.rows = Array.from({ length: 64 }, (_, cell) =>
      Array.from({ length: points }, (__, at) => {
        if (cell === EMPTY) return 0;
        const kind = kindOf(cell);
        const seen = kind === SOLDIER ? PLAIN_KINDS + from(homeOf(cell)) : kind;
        const place = from(Math.floor(at / SIDE_POINTS)) * SIDE_POINTS + (at % SIDE_POINTS);
        return ((from(ownerOf(cell)) * kinds + seen) * points + place) * this.width;
      })
    );
  }

  /** Looks at a whole board and keeps what it saw as number `look` */
  lookAt(board: number[], look: number): void {
    const { width, sums } = this;
    const { pieces, bias } = this.learned;
    const at = look * width;
    for (let i = 0; i < width; i++) sums[at + i] = bias[i];
    for (let point = 0; point < board.length; point++) {
      if (board[point] === EMPTY) continue;
      const row = this.rows[board[point]][point];
      for (let i = 0; i < width; i++) sums[at + i] += pieces[row + i];
    }
  }

  /** What it sees after a move, from what it saw before */
  follow(look: number, cell: number, from: number, to: number, taken: number): void {
    const { width, sums } = this;
    const { pieces } = this.learned;
    const now = look * width;
    const before = now - width;
    const left = this.rows[cell][from];
    const reached = this.rows[cell][to];
    if (taken === EMPTY) {
      for (let i = 0; i < width; i++) {
        sums[now + i] = sums[before + i] + pieces[reached + i] - pieces[left + i];
      }
    } else {
      const gone = this.rows[taken][to];
      for (let i = 0; i < width; i++) {
        sums[now + i] =
          sums[before + i] + pieces[reached + i] - pieces[left + i] - pieces[gone + i];
      }
    }
  }

  judge(look: number, isMine: boolean, count: number): number {
    const { sums, learned } = this;
    const { neurons, last, lastBias, stages } = learned;
    const at = look * this.width;
    const stage = stages[count] * 2 + (isMine ? 0 : 1);
    const row = stage * neurons;
    let sum = lastBias[stage] + sums[at + neurons];
    for (let i = 0; i < neurons; i++) {
      const value = sums[at + i];
      if (value > 0) sum += (value < MOST ? value : MOST) * last[row + i];
    }
    return sum >> SHIFT;
  }
}

const minds = new Map<number, Mind>();

/** `rivals` says how many are left to play against; see `learnedFor` for the last one */
export function mindFor(sides: number, me: number, rivals: number, isLast: boolean): Mind {
  const key = (sides * 4 + me) * 8 + rivals * 2 + (isLast ? 1 : 0);
  let mind = minds.get(key);
  if (!mind) {
    mind = new Mind(learnedFor(sides, rivals, isLast), sides, me);
    minds.set(key, mind);
  }
  return mind;
}
