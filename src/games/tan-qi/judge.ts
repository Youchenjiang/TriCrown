/**
 * What a computer thinks of a position
 */

import type { Style } from '../types';
import { ARENA, State, countPieces, playerCountOf } from './engine';
import type { Spot } from './physics';
import { ownerOf } from './units';

/** What a piece is worth to its side */
export const WORTH = [1.35, 1.1, 1.2, 1.3, 0.8];

/** From 0 in the middle to 1 at the edge, rising fast at the end */
function danger([x, y]: Spot, radius: number): number {
  const part = Math.sqrt(x * x + y * y) / radius;
  return part * part * part;
}

/** How good it is for a player that everybody ends there */
export function judge(
  state: State,
  player: number,
  spots: (Spot | null)[],
  { greed = 1, care = 1, chase = 1 }: Style
): number {
  const players = playerCountOf(state);
  const counts = Array.from({ length: players }, (_, side) => countPieces(state, side));
  const most = Math.max(...counts.filter((_, side) => side !== player));
  // Behind the fence the edge is no danger yet, but it soon will be
  const radius = Math.min(state.radius, ARENA);
  let score = 0;
  let own = 0;
  const left = counts.map(() => 0);
  spots.forEach((spot, piece) => {
    if (!state.spots[piece]) return;
    const side = ownerOf(piece);
    const worth = WORTH[state.kinds[piece]];
    if (spot) left[side] += 1;
    const value = spot ? worth * (1 - 0.42 * danger(spot, radius)) : 0;
    // Whoever is ahead is everybody's rival
    const isAhead = counts[side] === most;
    const weight =
      side === player
        ? care
        : (-(0.55 + 0.09 * counts[side]) / (players - 1) ** 0.5) * greed * (isAhead ? chase : 1);
    score += value * weight;
    if (side === player && spot) own += 1;
  });
  left.forEach((count, side) => {
    if (count === 0 && counts[side] > 0) score += side === player ? -20 : 1.5;
  });
  if (own > 0 && left.every((count, side) => side === player || count === 0)) score += 50;
  return score;
}
