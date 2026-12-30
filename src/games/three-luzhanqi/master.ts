/**
 * How the master of army chess thinks: it tries every move and tells by what it learned who will
 * win from there. For a clash it goes through every way it can end, as likely as its own
 * knowledge makes each of them.
 *
 * It gets the same view as a person on that side, so it cannot peek.
 */

import type { ThinkingOptions } from '../types';
import { readChances } from './beliefs';
import { countWins } from './computer';
import {
  ArmyAction,
  ArmyState,
  NOBODY,
  QUIET_LIMIT,
  engine,
  isPreparing,
  sideOf,
  slotOf,
} from './engine';
import { ARMY_SIZE } from './map';
import { Knowledge, mindFor } from './mind';
import { COMMANDER, FLAG, KINDS, Outcome, UNKNOWN, clash } from './pieces';

/** What a draw is worth, with 1 for a win */
const DRAWN = 0.25;
/** Moves this close to each other, as a chance to win, are as good as the same */
const SAME = 0.004;
/** Ways for a clash to end that are less likely than this are not looked at */
const LEAST = 0.0005;

const FLAG_KIND = KINDS.indexOf(FLAG);
const OUTCOMES: Outcome[] = ['attacker', 'defender', 'none'];
/** How a clash ends, by the kinds of both */
const ENDS = [...KINDS].map(own => [...KINDS].map(other => OUTCOMES.indexOf(clash(own, other))));
const [WON, LOST] = [0, 1];

const kindsOf = (army: string) => [...army].map(kind => KINDS.indexOf(kind));

export function readKnowledge(view: ArmyState, me: number): Knowledge {
  return {
    me,
    own: kindsOf(view.armies[me]),
    chances: readChances(view),
    board: view.board,
    out: view.out,
    taken: view.taken,
    quiet: view.quiet,
    turn: view.turn,
    wins: countWins(view),
    isOpen: view.armies.map((army, side) => {
      const commander = army.indexOf(COMMANDER);
      return (
        !view.out[side] && commander >= 0 && !view.board.includes(side * ARMY_SIZE + commander)
      );
    }),
  };
}

const worthOf = (chances: number[]) => chances[0] + DRAWN * chances[chances.length - 1];

/** What the position is worth once the turn has been passed on */
function judge(position: Knowledge): number {
  const { me, out, taken } = position;
  const inGame = out.flatMap((isOut, side) => (isOut ? [] : [side]));
  if (inGame.length === 1) return inGame[0] === me ? 1 : 0;
  if (position.quiet >= QUIET_LIMIT) {
    const most = Math.max(...inGame.map(side => taken[side]));
    if (taken[me] < most) return 0;
    return inGame.filter(side => taken[side] === most).length === 1 ? 1 : DRAWN;
  }
  let turn = position.turn;
  do turn = (turn + 1) % out.length;
  while (out[turn]);
  return worthOf(mindFor(out.length).foresee({ ...position, turn }));
}

/** What a move is worth, over all that may come of it */
export function judgeMove(now: Knowledge, from: number, to: number): number {
  const piece = now.board[from];
  const target = now.board[to];
  const board = [...now.board];
  board[from] = NOBODY;
  if (target === NOBODY) {
    board[to] = piece;
    return judge({ ...now, board, quiet: now.quiet + 1 });
  }

  const row = now.chances[target];
  const ends = ENDS[now.own[slotOf(piece)]];
  const rival = sideOf(target);
  const after = (end: number): Knowledge => {
    const next = { ...now, board: [...board], quiet: 0, wins: [...now.wins] };
    next.taken = now.taken.map((count, side) =>
      (side === now.me && end !== LOST) || (side === rival && end !== WON) ? count + 1 : count
    );
    next.board[to] = end === WON ? piece : end === LOST ? target : NOBODY;
    if (end !== WON && KINDS[now.own[slotOf(piece)]] === COMMANDER) {
      next.isOpen = now.isOpen.map((isOpen, side) => isOpen || side === now.me);
    }
    if (end === WON) next.wins[piece] += 1;
    if (end === LOST) {
      // It is one of those that can win this
      next.wins[target] += 1;
      const known = row.map((chance, kind) => (ends[kind] === LOST ? chance : 0));
      const total = known.reduce((a, b) => a + b, 0);
      next.chances = [...now.chances];
      next.chances[target] = known.map(chance => chance / total);
    }
    return next;
  };

  let worth = 0;
  let total = 0;
  const add = (chance: number, next: () => Knowledge) => {
    if (chance <= LEAST) return;
    total += chance;
    worth += chance * judge(next());
  };
  for (let end = 0; end < OUTCOMES.length; end++) {
    let chance = 0;
    row.forEach((part, kind) => {
      if (ends[kind] === end && kind !== FLAG_KIND) chance += part;
    });
    add(chance, () => after(end));
  }
  add(row[FLAG_KIND], () => {
    // That side is out, and takes its pieces along
    const next = after(WON);
    next.out = now.out.map((isOut, side) => isOut || side === rival);
    next.board = next.board.map(one => (one !== NOBODY && sideOf(one) === rival ? NOBODY : one));
    return next;
  });
  return total > 0 ? worth / total : 0;
}

/** The setup it would rather play, now that nobody knows anything of the others */
function chooseSetup(view: ArmyState, me: number, options: ThinkingOptions): ArmyAction {
  const setups = engine.legalActions(view, me) as Extract<ArmyAction, { type: 'setup' }>[];
  return pickBest(setups, options, ({ layout }) => {
    const armies = view.armies.map((_, side) => (side === me ? layout : UNKNOWN.repeat(ARMY_SIZE)));
    const position = readKnowledge({ ...view, armies }, me);
    return worthOf(mindFor(armies.length).foresee(position));
  });
}

function pickBest<T>(list: T[], options: ThinkingOptions, judgeOne: (one: T) => number): T {
  let best = list[0];
  let most = -Infinity;
  for (const one of list) {
    // Not always the same among equals, or it could be read
    const worth = judgeOne(one) + SAME * options.random();
    if (worth > most) {
      most = worth;
      best = one;
    }
    if (options.isPastDeadline()) break;
  }
  return best;
}

export function thinkAsMaster(view: ArmyState, me: number, options: ThinkingOptions): ArmyAction {
  if (isPreparing(view)) return chooseSetup(view, me, options);
  const now = readKnowledge(view, me);
  mindFor(view.out.length).remember(now);
  const moves = engine.legalActions(view, me) as Extract<ArmyAction, { type: 'move' }>[];
  return pickBest(moves, options, ({ from, to }) => judgeMove(now, from, to));
}
