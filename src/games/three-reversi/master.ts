/**
 * How the master thinks: it tells how likely everybody is to win from what it learned in its games
 * against itself, and looks ahead along what everybody likes best.
 */

import type { ThinkingOptions } from '../types';
import { Net, add, foresee, readNet } from '../net';
import { lookDeep } from '../duel';
import { Branch, lookAhead } from '../tree';
import { playToTheEnd } from './ending';
import { EMPTY, ReversiState, countStones, findPlacements, getGrid } from './engine';
import { LEARNED } from './learned';

/** Looks at what may come before it answers; phones run out of time first */
const LOOKS = { 2: 1200, 3: 1500 };
/** With this many cells left for two it sees the game through to the end, best guesses first */
const ENDING = 10;
const LOOKS_BEFORE_ENDING = 30;
/** Among those that win, more stones are better */
const PRIDE = 0.0001;

interface Position {
  stones: number[];
  counts: number[];
  empties: number;
  /** What the net carries along */
  sums: number[];
}

/** What it learned, and what a stone changes in the sums */
interface Mind {
  net: Net;
  /** For each cell and player, what a new stone adds */
  placed: number[][];
  /** For each cell, player and whoever held it before, what turning it changes */
  turned: number[][];
}

const minds: Record<number, Mind> = {};

function mindFor(players: number): Mind {
  if (minds[players]) return minds[players];
  const net = readNet(LEARNED[players]);
  const { cellCount } = getGrid(players);
  const placed = net.rows.slice(0, cellCount * players);
  const turned = placed.flatMap((row, index) => {
    const cell = index - (index % players);
    return Array.from({ length: players }, (_, before) =>
      row.map((value, i) => value - placed[cell + before][i])
    );
  });
  return (minds[players] = { net, placed, turned });
}

export function thinkAsMaster(
  { playerCount, stones }: ReversiState,
  player: number,
  { isPastDeadline }: Pick<ThinkingOptions, 'isPastDeadline'>
): number {
  const grid = getGrid(playerCount);
  const { rays, cellCount } = grid;
  const { net, placed, turned } = mindFor(playerCount);

  const canPlace = (at: number[], who: number, cell: number): boolean => {
    const all = rays[cell];
    for (let d = 0; d < all.length; d++) {
      const ray = all[d];
      let n = 0;
      let stone = EMPTY;
      while (n < ray.length && (stone = at[ray[n]]) !== EMPTY && stone !== who) n++;
      if (n > 0 && n < ray.length && stone === who) return true;
    }
    return false;
  };
  const canGo = ({ stones: at, counts }: Position, who: number): boolean => {
    if (counts[who] === 0) return true;
    for (let cell = 0; cell < cellCount; cell++) {
      if (at[cell] === EMPTY && canPlace(at, who, cell)) return true;
    }
    return false;
  };
  const nextAfter = (position: Position, who: number): number | null => {
    if (position.empties === 0) return null;
    for (let i = 1; i <= playerCount; i++) {
      const next = (who + i) % playerCount;
      if (canGo(position, next)) return next;
    }
    return null;
  };

  const chancesIn = ({ counts, empties, sums }: Position, turn: number | null): number[] => {
    if (turn === null) {
      const most = Math.max(...counts);
      const leaders = counts.filter(count => count === most).length;
      return counts.map(count => (count === most ? 1 / leaders : 0) + count * PRIDE);
    }
    const told = [empties / cellCount];
    for (let p = 0; p < playerCount; p++) told.push(counts[p] / cellCount);
    return foresee(net, sums, net.rows[cellCount * playerCount + turn], told);
  };

  const grow = (position: Position, who: number): Branch<Position, number>[] =>
    findPlacements(grid, position.stones, who).map(({ cell, flips }) => {
      const after: Position = {
        stones: position.stones.slice(),
        counts: position.counts.slice(),
        empties: position.empties - 1,
        sums: position.sums.slice(),
      };
      after.stones[cell] = who;
      add(after.sums, placed[cell * playerCount + who]);
      for (const index of flips) {
        const before = position.stones[index];
        after.stones[index] = who;
        after.counts[before]--;
        add(after.sums, turned[(index * playerCount + who) * playerCount + before]);
      }
      after.counts[who] += flips.length + 1;
      const turn = nextAfter(after, who);
      return { action: cell, after, turn, chances: chancesIn(after, turn) };
    });

  const now: Position = {
    stones,
    counts: countStones({ playerCount, stones, turn: player, last: null }),
    empties: stones.filter(stone => stone === EMPTY).length,
    sums: [...net.start],
  };
  stones.forEach((stone, cell) => {
    if (stone !== EMPTY) add(now.sums, placed[cell * playerCount + stone]);
  });
  const branches = grow(now, player);
  if (branches.length === 1) return branches[0].action;
  if (playerCount === 3) {
    return lookAhead(player, branches, grow, { looks: LOOKS[3], isPastDeadline });
  }
  const isEnding = now.empties <= ENDING && now.counts[player] > 0;
  const looks = isEnding ? LOOKS_BEFORE_ENDING : LOOKS[2];
  const best = lookDeep(player, branches, grow, { looks, isPastDeadline });
  const cells = best.map(({ action }) => action);
  const last = isEnding ? playToTheEnd(grid, stones, player, cells, isPastDeadline) : null;
  return last ?? cells[0];
}
