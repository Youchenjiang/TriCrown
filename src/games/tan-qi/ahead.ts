/**
 * How the hard computer thinks: it tries the most promising shots out, and for the best of them it
 * goes on in its head. What do the others answer, and what is left to do then?
 */

import type { ThinkingOptions } from '../types';
import { State, engine, isAllowed, playerCountOf } from './engine';
import { judge } from './judge';
import { Personality, isLate, likingOf } from './personalities';
import type { Shot } from './physics';
import { Aims, findIdeas, findWays, shaken } from './shots';

/** Its own next shot: from all sides */
const OWN_AIMS: Aims = {
  sides: [0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8],
  pulls: [1, 0.75, 0.5],
  drops: [60, 130, 210],
};

/** How closely it looks at what comes after its shot */
interface Care {
  aims: Aims;
  /** Shots it thinks on about */
  favourites: number;
  /** Times it does, each time with another small mistake of the hand */
  rounds: number;
  /** Answers it looks at for each of the others, and shots of its own after them */
  answers: number;
  followUps: number;
  /** How much it believes that the others find the best answer */
  belief: number;
  /** Whether it also thinks of going anywhere else, not only to a rival or to the middle */
  roams: boolean;
}
/** While many are left, a rough look is enough, and there is no time for more */
const MANY: Care = {
  aims: { sides: [0, -0.45, 0.45], pulls: [1], drops: [130] },
  favourites: 8,
  rounds: 4,
  answers: 6,
  followUps: 5,
  belief: 0.7,
  roams: false,
};
/** With only a few left, one shot decides: whoever takes a bait at the edge is thrown out next */
const FEW: Care = {
  aims: { sides: [0, -0.3, 0.3, -0.6, 0.6], pulls: [1, 0.7], drops: [60, 130, 210] },
  favourites: 12,
  rounds: 5,
  answers: 14,
  followUps: 6,
  belief: 0.85,
  roams: true,
};
/** Shots tried out */
const TRIES = 50;
/** It thinks on about this part of them the next time, the best so far, but two at least */
const KEPT = 0.6;
/** How much it believes that it can go on as planned */
const PLAN = 0.9;
/** It gives in to its liking for weight only so far: it can't tell as well what that costs it */
const HEFT = 0.2;

type Options = Pick<ThinkingOptions, 'random' | 'isPastDeadline' | 'style'>;

interface Favourite {
  shot: Shot;
  after: State;
  /** Of all thoughts about it so far */
  sum: number;
  times: number;
}
const valueOf = ({ sum, times }: Favourite) => sum / times;

/** The best shot somebody has at a rough look, and what it leads to */
function findBest(
  state: State,
  player: number,
  aims: Aims,
  tries: number,
  worth: (after: State) => number,
  isPastDeadline: () => boolean
): { after: State; value: number } | null {
  let best: { after: State; value: number } | null = null;
  for (const shot of findIdeas(state, player, aims, tries)) {
    if (best && isPastDeadline()) break;
    const after = engine.apply(state, player, shot);
    const value = worth(after);
    if (!best || value > best.value) best = { after, value };
  }
  return best;
}

/**
 * `hand` is how far off it will shoot in the end. Null when nobody is within reach and nobody has
 * to go back from the edge.
 */
export function thinkAhead(
  state: State,
  player: number,
  hand: number,
  personality: Personality | null,
  { random, isPastDeadline, style = {} }: Options
): Shot | null {
  const {
    aims,
    favourites: most,
    rounds,
    answers,
    followUps,
    belief,
    roams,
  } = isLate(state) ? FEW : MANY;
  const own = isLate(state) ? null : personality;
  const worthOf = (after: State) =>
    judge(state, player, after.spots, style) +
    (own ? likingOf(own, state, after, player, HEFT) : 0);

  /** What a position is worth once everybody had their turn */
  const thinkOn = (after: State): number => {
    let now = after;
    // Whoever knocked somebody out with a general goes on at once
    for (let i = 0; i < playerCountOf(state) && !engine.result(now); i++) {
      const { turn } = now;
      if (turn === player && i > 0) break;
      const from = now;
      const worthForThem = ({ spots }: State) => judge(from, turn, spots, {});
      const answer = findBest(now, turn, aims, answers, worthForThem, isPastDeadline);
      if (!answer) break;
      now = answer.after;
    }
    let value = worthOf(now);
    if (now.turn === player && !engine.result(now)) {
      const next = findBest(now, player, aims, followUps, worthOf, isPastDeadline);
      if (next) value += PLAN * Math.max(0, next.value - value);
    }
    return belief * value + (1 - belief) * worthOf(after);
  };

  const tried: Favourite[] = [];
  for (const shot of [
    ...findIdeas(state, player, OWN_AIMS, TRIES, true),
    ...(roams ? findWays(state, player) : []),
  ]) {
    if (tried.length > 0 && isPastDeadline()) break;
    const after = engine.apply(state, player, shot);
    tried.push({ shot, after, sum: worthOf(after), times: 1 });
  }
  if (tried.length === 0) return null;
  const byValue = (a: Favourite, b: Favourite) => valueOf(b) - valueOf(a);
  let favourites = tried.sort(byValue).slice(0, most);

  for (let round = 0; round < rounds && !isPastDeadline(); round++) {
    const thought: Favourite[] = [];
    for (const { shot, after, sum, times } of favourites) {
      if (thought.length > 0 && isPastDeadline()) break;
      const missed = shaken(shot, 1.5 * hand, random);
      const isExact = round === 0 || !isAllowed(state, player, missed);
      const value = thinkOn(isExact ? after : engine.apply(state, player, missed));
      // What it looked like at once says little next to that
      thought.push({
        shot,
        after,
        sum: round === 0 ? value : sum + value,
        times: round === 0 ? 1 : times + 1,
      });
    }
    const kept = Math.max(2, Math.ceil(favourites.length * KEPT));
    favourites = thought.sort(byValue).slice(0, kept);
  }
  return favourites[0].shot;
}
