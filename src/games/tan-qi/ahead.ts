/**
 * How the hard computer thinks: it tries the most promising shots out, and for the best of them it
 * goes on in its head. What do the others answer, and what is left to do then?
 */

import type { ThinkingOptions } from '../types';
import { State, engine, isAllowed, playerCountOf } from './engine';
import { judge } from './judge';
import type { Shot } from './physics';
import { Aims, findIdeas, shaken } from './shots';

/** Its own next shot: from all sides */
const OWN_AIMS: Aims = {
  sides: [0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8],
  pulls: [1, 0.75, 0.5],
  drops: [60, 130, 210],
};
/** What comes later: a rough look is enough */
const LATER_AIMS: Aims = { sides: [0, -0.45, 0.45], pulls: [1], drops: [130] };

/** Shots tried out, and how many of them it thinks on about */
const TRIES = 50;
const FAVOURITES = 8;
/** Times it thinks on about them, each time with another small mistake of the hand... */
const ROUNDS = 4;
/** ...and with this part of them, the best so far, but two at least */
const KEPT = 0.6;
/** Answers it looks at for each of the others, and shots of its own after them */
const ANSWERS = 6;
const FOLLOW_UPS = 5;
/** How much it believes that the others find the best answer, and that it can go on as planned */
const BELIEF = 0.7;
const PLAN = 0.9;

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
  tries: number,
  worth: (after: State) => number,
  isPastDeadline: () => boolean
): { after: State; value: number } | null {
  let best: { after: State; value: number } | null = null;
  for (const shot of findIdeas(state, player, LATER_AIMS, tries)) {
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
  { random, isPastDeadline, style = {} }: Options
): Shot | null {
  const worthOf = ({ spots }: State) => judge(state, player, spots, style);

  /** What a position is worth once everybody had their turn */
  const thinkOn = (after: State): number => {
    let now = after;
    // Whoever knocked somebody out with a general goes on at once
    for (let i = 0; i < playerCountOf(state) && !engine.result(now); i++) {
      const { turn } = now;
      if (turn === player && i > 0) break;
      const from = now;
      const worthForThem = ({ spots }: State) => judge(from, turn, spots, {});
      const answer = findBest(now, turn, ANSWERS, worthForThem, isPastDeadline);
      if (!answer) break;
      now = answer.after;
    }
    let value = worthOf(now);
    if (now.turn === player && !engine.result(now)) {
      const next = findBest(now, player, FOLLOW_UPS, worthOf, isPastDeadline);
      if (next) value += PLAN * Math.max(0, next.value - value);
    }
    return BELIEF * value + (1 - BELIEF) * worthOf(after);
  };

  const tried: Favourite[] = [];
  for (const shot of findIdeas(state, player, OWN_AIMS, TRIES, true)) {
    if (tried.length > 0 && isPastDeadline()) break;
    const after = engine.apply(state, player, shot);
    tried.push({ shot, after, sum: worthOf(after), times: 1 });
  }
  if (tried.length === 0) return null;
  const byValue = (a: Favourite, b: Favourite) => valueOf(b) - valueOf(a);
  let favourites = tried.sort(byValue).slice(0, FAVOURITES);

  for (let round = 0; round < ROUNDS && !isPastDeadline(); round++) {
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
    const most = Math.max(2, Math.ceil(favourites.length * KEPT));
    favourites = thought.sort(byValue).slice(0, most);
  }
  return favourites[0].shot;
}
