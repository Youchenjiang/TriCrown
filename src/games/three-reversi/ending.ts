/**
 * The end of a game for two, seen through to the last stone. Only stones are counted here, so it
 * needs nothing of what the master learned.
 */

import { EMPTY } from './engine';
import type { Grid } from './grid';

class OutOfTime extends Error {}

/** So many positions go by between two looks at the clock */
const CLOCK = 64;

/**
 * Where `player` goes to end with as many stones more than the other as can be, or null when there
 * was no time to find out. `cells` are the places to try first.
 */
export function playToTheEnd(
  { rays, corners }: Grid,
  position: number[],
  player: number,
  cells: number[],
  isPastDeadline: () => boolean
): number | null {
  const stones = position.slice();
  // Corners first: they decide most, and the rest is cut short by them
  const empty = stones
    .flatMap((stone, cell) => (stone === EMPTY ? [cell] : []))
    .sort((a, b) => Number(corners.includes(b)) - Number(corners.includes(a)));
  let positions = 0;

  /** Turns what is trapped from here, writes it down in `turned` and says how many those were */
  const place = (cell: number, who: number, turned: number[]): number => {
    const other = 1 - who;
    const all = rays[cell];
    let count = 0;
    for (let d = 0; d < all.length; d++) {
      const ray = all[d];
      const length = ray.length;
      let n = 0;
      while (n < length && stones[ray[n]] === other) n++;
      if (n === 0 || n === length || stones[ray[n]] !== who) continue;
      while (n > 0) turned[count++] = ray[--n];
    }
    if (count > 0) {
      stones[cell] = who;
      for (let i = 0; i < count; i++) stones[turned[i]] = who;
    }
    return count;
  };
  const takeBack = (cell: number, who: number, turned: number[], count: number) => {
    stones[cell] = EMPTY;
    for (let i = 0; i < count; i++) stones[turned[i]] = 1 - who;
  };

  /** Stones `who` ends up ahead; `lead` is how far they are now */
  const see = (
    who: number,
    lead: number,
    least: number,
    most: number,
    skipped: boolean
  ): number => {
    if (++positions % CLOCK === 0 && isPastDeadline()) throw new OutOfTime();
    let best = -Infinity;
    const turned: number[] = [];
    for (let i = 0; i < empty.length; i++) {
      const cell = empty[i];
      if (stones[cell] !== EMPTY) continue;
      const count = place(cell, who, turned);
      if (count === 0) continue;
      const score = -see(1 - who, -(lead + 2 * count + 1), -most, -least, false);
      takeBack(cell, who, turned, count);
      if (score > best) {
        best = score;
        if (score > least) least = score;
        if (least >= most) return best;
      }
    }
    if (best > -Infinity) return best;
    return skipped ? lead : -see(1 - who, -lead, -most, -least, true);
  };

  const lead = stones.reduce(
    (sum, stone) => (stone === EMPTY ? sum : sum + (stone === player ? 1 : -1)),
    0
  );
  let best: number | null = null;
  let most = -Infinity;
  try {
    for (const cell of cells) {
      const turned: number[] = [];
      const count = place(cell, player, turned);
      const score = -see(1 - player, -(lead + 2 * count + 1), -Infinity, -most, false);
      takeBack(cell, player, turned, count);
      if (score > most) {
        most = score;
        best = cell;
      }
    }
    return best;
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
    return null;
  }
}
