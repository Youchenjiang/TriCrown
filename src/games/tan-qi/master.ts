/**
 * How the master thinks: it looks ahead like the hard computer, but tells by what it learned from
 * playing against itself who will win from there. Baits and traps come of that by themselves: a
 * piece at the edge is fine as long as whoever takes it is thrown out next.
 */

import type { ThinkingOptions } from '../types';
import { State, engine, isAllowed, playerCountOf } from './engine';
import { foresee } from './mind';
import { Way, isLate, likingAfterwards, likingOf } from './personalities';
import type { Shot } from './physics';
import { Aims, findIdeas, findWays, shaken } from './shots';

/** Its own next shot: from all sides */
const OWN_AIMS: Aims = {
  sides: [0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8],
  pulls: [1, 0.75, 0.5],
  drops: [60, 130, 210],
};
/** The answers of the others */
const THEIR_AIMS: Aims = {
  sides: [0, -0.3, 0.3, -0.6, 0.6],
  pulls: [1, 0.7],
  drops: [60, 130, 210],
};
const TRIES = 60;
const ANSWERS = 14;
/** Shots it thinks on about, how often, and the part of them that is left each time */
const FAVOURITES = 8;
const ROUNDS = 4;
const KEPT = 0.6;
/** How much it believes that the others find the best answer */
const BELIEF = 0.8;
/** What a whole piece is to its liking, as a chance to win: little, for it wants to win */
const LIKING = 0.05;

type Options = Pick<ThinkingOptions, 'random' | 'isPastDeadline'>;

interface Favourite {
  shot: Shot;
  after: State;
  liking: number;
  /** Of all thoughts about it so far */
  sum: number;
  times: number;
}
const valueOf = ({ sum, times, liking }: Favourite) => sum / times + liking;
const byValue = (a: Favourite, b: Favourite) => valueOf(b) - valueOf(a);

export function thinkAsMaster(
  state: State,
  player: number,
  hand: number,
  way: Way | null,
  { random, isPastDeadline }: Options
): Shot | null {
  const own = isLate(state) ? null : way;
  /** How good it still is for it once everybody has answered as they like best */
  const thinkOn = (after: State): number => {
    let now = after;
    let chances = foresee(after);
    const plain = chances[player];
    for (let i = 0; i < playerCountOf(state) && !engine.result(now); i++) {
      const { turn } = now;
      if (turn === player && i > 0) break;
      let best: { after: State; chances: number[] } | null = null;
      for (const shot of findIdeas(now, turn, THEIR_AIMS, ANSWERS, true)) {
        if (best && isPastDeadline()) break;
        const then = engine.apply(now, turn, shot);
        const theirs = foresee(then);
        if (!best || theirs[turn] > best.chances[turn]) best = { after: then, chances: theirs };
      }
      if (!best) break;
      now = best.after;
      chances = best.chances;
    }
    const liking = own ? LIKING * likingAfterwards(own, state, now) : 0;
    return BELIEF * chances[player] + (1 - BELIEF) * plain + liking;
  };

  const tried: Favourite[] = [];
  const shots = [...findIdeas(state, player, OWN_AIMS, TRIES, true), ...findWays(state, player)];
  for (const shot of shots) {
    if (tried.length > 0 && isPastDeadline()) break;
    const after = engine.apply(state, player, shot);
    const liking = own ? LIKING * likingOf(own, state, after, player) : 0;
    tried.push({ shot, after, liking, sum: foresee(after)[player], times: 1 });
  }
  if (tried.length === 0) return null;
  let favourites = tried.sort(byValue).slice(0, FAVOURITES);

  for (let round = 0; round < ROUNDS && !isPastDeadline(); round++) {
    const thought: Favourite[] = [];
    for (const one of favourites) {
      if (thought.length > 0 && isPastDeadline()) break;
      const missed = shaken(one.shot, 1.5 * hand, random);
      const isExact = round === 0 || !isAllowed(state, player, missed);
      const value = thinkOn(isExact ? one.after : engine.apply(state, player, missed));
      // What it looked like at once says little next to that
      const [sum, times] = round === 0 ? [value, 1] : [one.sum + value, one.times + 1];
      thought.push({ ...one, sum, times });
    }
    const kept = Math.max(2, Math.ceil(favourites.length * KEPT));
    favourites = thought.sort(byValue).slice(0, kept);
  }
  return favourites[0].shot;
}
