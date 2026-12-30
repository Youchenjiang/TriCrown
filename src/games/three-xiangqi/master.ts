/**
 * How the master thinks. Like the hard computer it lets its rivals answer as one, whichever hurts
 * most, and ends every line with captures only. It gets much further in the same time: it plays on
 * one board without copying, follows doubtful moves less deeply, and tells how good a position is
 * by what it learned from games against itself.
 * Pure TypeScript - NO React dependencies
 */

import type { ThinkingOptions } from '../types';
import { EMPTY, XiangqiAction, XiangqiState, engine, fingerprint, nextSide } from './engine';
import { DEEPEST, Field, KIND, NO_MOVE, OWNER, keyOf } from './field';

/** How much a search may look at, and what it has to tell */
interface Limits {
  nodes: number;
  /** Random score added to each move, where a soldier at home is worth 10 */
  noise: number;
  /** Taken off a move that brings back a position of this game */
  repeat: number;
  /** Tells the exact score of all moves that are this close to the best */
  margin: number;
}

/** How long it thinks at the most, in positions looked at */
const MOST_NODES = 60000;
/** With one rival left, or from the beginning: just as far ahead as it gets */
const ALONE: Limits = { nodes: MOST_NODES, noise: 1, repeat: 40, margin: 0 };
/** With two: the good moves first, then what the rivals answer, and then how that looks */
const FIRST: Limits = { nodes: 3000, noise: 1, repeat: 40, margin: 100 };
const ANSWER: Limits = { nodes: 500, noise: 0, repeat: 0, margin: 0 };
const AFTERWARDS: Limits = { nodes: 200, noise: 0, repeat: 0, margin: 0 };
/** So many moves are thought about once more */
const CLOSE_ONES = 10;
/** The later look at a move counts twice as much as the one before */
const TRUST = 0.67;
/** Exact scores for all good moves only up to here, deeper it would take too long */
const MARGIN_DEPTH = 2;

/** Captures followed at the end of each line */
const CAPTURES = 7;
/** Nobody wins: worse than an even game */
const DRAW = -30;
/** Passing the turn is tried from this depth on, and looked at so much less deeply */
const PASS_DEPTH = 2;
const PASS_LESS = 3;
/** So near the end of a line, being this far ahead for each turn is good enough */
const SAFE_DEPTH = 3;
const SAFE_MARGIN = 45;
/** And quiet moves cannot make up for being this far behind */
const HOPELESS_DEPTH = 2;
const HOPELESS_MARGIN = 60;
/** A capture that cannot bring the score back within this is not worth a look */
const CAPTURE_MARGIN = 40;
/** From the fourth quiet move on they are looked at less deeply, if there is any depth to save */
const LATE_FROM = 3;
const LATE_DEPTH = 3;
const LATE_STEP = 10;
const LATE_MOST = 3;
/** Checks make a line longer only this far ahead */
const MOST_EXTENDED = 24;
/** Without a guess at the best move, a look this deep is made one less deep */
const GUESSED_DEPTH = 4;
/** What it is worth to knock a rival out besides its pieces, or that a rival does */
const MATED_RIVAL_BONUS = 200;
/** Enough to see what can be taken at once, even without any time left */
const LEAST_NODES = 2500;

/** Worth of each kind of piece: general, guard, elephant, horse, chariot, cannon, soldier */
const VALUES = [0, 22, 22, 90, 200, 96, 12];
const MATE = 100000;
const SURE = MATE / 2;
const INFINITE = MATE * 2;

const [EXACT, AT_LEAST, AT_MOST] = [0, 1, 2];
const TABLE_SIZE = 1 << 16;

/** What one side found out while it was looking ahead */
class Memory {
  /** By position: the other half of its number, the best move, the score, and depth and bound */
  readonly keys = new Int32Array(TABLE_SIZE);
  readonly moves = new Int32Array(TABLE_SIZE);
  readonly scores = new Int32Array(TABLE_SIZE);
  readonly depths = new Int32Array(TABLE_SIZE);
  /** How often a quiet move turned out strong, by piece and goal */
  readonly history: number[] = new Array(64 * 256).fill(0);

  forget(): void {
    this.depths.fill(-1);
    this.history.fill(0);
  }
}
/** One for each side, and one more for how things look afterwards */
const memories: Memory[] = [];
const memoryOf = (index: number): Memory => (memories[index] ??= new Memory());

const perPly = <T>(make: () => T): T[] => Array.from({ length: DEEPEST + 2 }, make);
/** Room to write moves in, one list for every ply */
const LISTS = perPly(() => new Array<number>(256).fill(0));
const RANKS = perPly(() => new Array<number>(256).fill(0));

class Search {
  nodes = 0;
  isStopped = false;
  private readonly rivals: number[];
  private readonly sides: number[];
  /** By ply: which sides are in check */
  private readonly checks: number[][];
  private readonly pathA: number[] = new Array(DEEPEST + 2).fill(0);
  private readonly pathB: number[] = new Array(DEEPEST + 2).fill(0);
  /** Quiet moves that were strong at the same ply, two each */
  private readonly killers: number[] = new Array((DEEPEST + 2) * 2).fill(NO_MOVE);
  /** Has to go on for now, even when time is up */
  isPatient = false;

  constructor(
    private readonly field: Field,
    private readonly nodeLimit: number,
    private readonly memory: Memory,
    private readonly isPastDeadline: () => boolean,
    /** Positions of the game so far */
    private readonly past: Set<number>
  ) {
    const { out, me } = field;
    this.sides = out.flatMap((isOut, side) => (isOut ? [] : [side]));
    this.rivals = this.sides.filter(side => side !== me);
    this.checks = perPly(() => out.map(() => 0));
    this.sides.forEach(side => (this.checks[0][side] = field.checkerOf(side) >= 0 ? 1 : 0));
    this.pathA[0] = field.keyA;
    this.pathB[0] = field.keyB;
  }

  private shouldStop(): boolean {
    this.nodes += 1;
    if (this.nodes > this.nodeLimit) this.isStopped = true;
    else if ((this.nodes & 63) === 0 && this.isPastDeadline()) {
      this.isStopped = !this.isPatient || this.nodes > LEAST_NODES;
    }
    return this.isStopped;
  }

  /** Who is in check after a move of `mover`, for the ply it leads to */
  private noteChecks(deep: number, mover: number): void {
    const { field, sides } = this;
    const before = this.checks[deep - 1];
    const now = this.checks[deep];
    for (let i = 0; i < sides.length; i++) {
      const side = sides[i];
      if (side === mover) now[side] = 0;
      else if (before[side] === 0) now[side] = field.isNewlyChecked(side) ? 1 : 0;
      else now[side] = field.checkerOf(side) >= 0 ? 1 : 0;
    }
  }

  /** Did a side make a move that leaves it in check? */
  private isLeftChecked(side: number, deep: number): boolean {
    const { field } = this;
    return this.checks[deep][side] === 0 ? field.isNewlyChecked(side) : field.checkerOf(side) >= 0;
  }

  /** Can a side in check get out of it? */
  private canEscape(side: number, deep: number): boolean {
    const { field } = this;
    const list = LISTS[deep];
    const n = field.list(side, false, list, field.list(side, true, list, 0));
    for (let i = 0; i < n; i++) {
      field.play(list[i]);
      const isSafe = field.checkerOf(side) < 0;
      field.undo();
      if (isSafe) return true;
    }
    return false;
  }

  /** Worth for `me` of a side being unable to move: whoever gave check gets its pieces */
  private fallen(side: number, deep: number): number {
    const { field, rivals } = this;
    if (side === field.me) return -MATE + deep;
    if (rivals.length === 1) return MATE - deep;
    const giver = field.checkerOf(side);
    const other = rivals[0] === side ? rivals[1] : rivals[0];
    if (giver === field.me) return field.judgeWithout(side, field.me) + MATED_RIVAL_BONUS - deep;
    return field.judgeWithout(side, other) - MATED_RIVAL_BONUS / 2 + deep;
  }

  /** Captures only; anyone may also decline */
  private captures(
    isMine: boolean,
    alpha: number,
    beta: number,
    deep: number,
    left: number
  ): number {
    const { field } = this;
    const isLast = this.shouldStop() || left === 0 || deep >= DEEPEST;
    const worth = field.judge(isMine);
    const now = isMine ? worth : -worth;
    if (now >= beta || isLast) return now;
    let best = now;
    if (best > alpha) alpha = best;

    const { board, me } = field;
    const list = LISTS[deep];
    const ranks = RANKS[deep];
    let n = 0;
    if (isMine) n = field.list(me, true, list, 0);
    else for (let i = 0; i < this.rivals.length; i++) n = field.list(this.rivals[i], true, list, n);
    let kept = 0;
    for (let i = 0; i < n; i++) {
      const move = list[i];
      const target = board[move & 255];
      // Rivals taking each other does not hurt
      if (!isMine && OWNER[target] !== me) continue;
      const worthTaken = VALUES[KIND[target]];
      if (now + worthTaken + CAPTURE_MARGIN <= alpha) continue;
      list[kept] = move;
      ranks[kept++] = worthTaken * 256 - VALUES[KIND[board[move >> 8]]];
    }
    for (let i = 0; i < kept; i++) {
      const move = this.pick(list, ranks, i, kept);
      const cell = board[move >> 8];
      const to = move & 255;
      if (VALUES[KIND[cell]] > VALUES[KIND[board[to]]] && field.isGuarded(to, !isMine)) continue;
      const side = OWNER[cell];
      field.play(move);
      if (this.isLeftChecked(side, deep)) {
        field.undo();
        continue;
      }
      this.noteChecks(deep + 1, side);
      const score = -this.captures(!isMine, -beta, -alpha, deep + 1, left - 1);
      field.undo();
      if (this.isStopped) return best;
      if (score > best) {
        best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) break;
      }
    }
    return best;
  }

  /** Brings the best of what is left to place `i` */
  private pick(list: number[], ranks: number[], i: number, n: number): number {
    let first = i;
    for (let j = i + 1; j < n; j++) if (ranks[j] > ranks[first]) first = j;
    const move = list[first];
    if (first !== i) {
      const rank = ranks[first];
      list[first] = list[i];
      ranks[first] = ranks[i];
      list[i] = move;
      ranks[i] = rank;
    }
    return move;
  }

  /** Turns go to and fro between `me` and the rivals. The score is for whoever moves. */
  search(
    isMine: boolean,
    depth: number,
    alpha: number,
    beta: number,
    deep: number,
    isPassed: boolean
  ): number {
    const { field, rivals } = this;
    const { keys, moves, scores, depths, history } = this.memory;
    const { me, board } = field;
    const checks = this.checks[deep];
    let isChecked = false;
    if (isMine) isChecked = checks[me] === 1;
    else for (let i = 0; i < rivals.length; i++) if (checks[rivals[i]] === 1) isChecked = true;
    if (isChecked && deep < MOST_EXTENDED && (isMine || rivals.length === 1)) depth += 1;
    if (depth <= 0) return this.captures(isMine, alpha, beta, deep, CAPTURES);
    if (this.shouldStop()) return 0; // The caller throws this away
    if (deep >= DEEPEST) return isMine ? field.judge(true) : -field.judge(false);

    const keyA = field.keyA;
    const keyB = isMine ? field.keyB : field.keyB ^ 0x15555555;
    if (!isPassed) {
      for (let i = deep - 2; i >= 0; i -= 2) {
        if (this.pathA[i] === keyA && this.pathB[i] === keyB) return isMine ? DRAW : -DRAW;
      }
      if (this.past.size > 0 && this.past.has(keyA) && deep <= 4) {
        return isMine ? DRAW : -DRAW;
      }
    }
    this.pathA[deep] = keyA;
    this.pathB[deep] = keyB;

    const slot = keyA & (TABLE_SIZE - 1);
    let first = NO_MOVE;
    if (depths[slot] >= 0 && keys[slot] === keyB) {
      first = moves[slot];
      const known = scores[slot];
      if (depths[slot] >> 2 >= depth && known < SURE && known > -SURE) {
        const bound = depths[slot] & 3;
        if (bound === EXACT) return known;
        if (bound === AT_LEAST && known >= beta) return known;
        if (bound === AT_MOST && known <= alpha) return known;
      }
    }

    // Two rivals: a mate happens, whatever the other one would rather do
    if (!isMine && isChecked && rivals.length > 1) {
      for (let i = 0; i < rivals.length; i++) {
        if (checks[rivals[i]] === 1 && !this.canEscape(rivals[i], deep)) {
          return -this.fallen(rivals[i], deep);
        }
      }
    }

    const isNarrow = beta - alpha === 1;
    let now = 0;
    if (!isChecked) {
      now = isMine ? field.judge(true) : -field.judge(false);
      if (isNarrow && beta < SURE && beta > -SURE) {
        // Far enough ahead, whatever comes
        if (depth <= SAFE_DEPTH && now - SAFE_MARGIN * depth >= beta) return now;
        // Good enough even after passing the turn: then the real moves are as well
        if (depth >= PASS_DEPTH && !isPassed && now >= beta) {
          const next = this.checks[deep + 1];
          for (let i = 0; i < checks.length; i++) next[i] = checks[i];
          const less = PASS_LESS + (depth > 6 ? 1 : 0);
          const score = -this.search(!isMine, depth - less, -beta, 1 - beta, deep + 1, true);
          if (this.isStopped) return 0;
          if (score >= beta) return score < SURE ? score : beta;
        }
      }
    }
    if (first === NO_MOVE && depth >= GUESSED_DEPTH) depth -= 1;

    const isHopeless =
      !isChecked &&
      depth <= HOPELESS_DEPTH &&
      now + HOPELESS_MARGIN * depth <= alpha &&
      alpha < SURE &&
      alpha > -SURE;
    const list = LISTS[deep];
    const ranks = RANKS[deep];
    const startAlpha = alpha;
    let best = -INFINITE;
    let bestMove = NO_MOVE;
    let tried = 0;
    let quiets = 0;
    /** Bits of the sides that were seen to have a move */
    let able = 0;

    // The best move of an earlier look, then captures, then the rest: often none of it is needed
    for (let stage = first === NO_MOVE ? 1 : 0; stage < 3 && alpha < beta; stage++) {
      let n = 0;
      if (stage === 0) {
        list[0] = first;
        ranks[0] = 0;
        n = 1;
      } else {
        if (isMine) n = field.list(me, stage === 1, list, 0);
        else {
          for (let i = 0; i < rivals.length; i++) {
            n = field.list(rivals[i], stage === 1, list, n);
          }
        }
        if (stage === 1) {
          for (let i = 0; i < n; i++) {
            const move = list[i];
            ranks[i] = VALUES[KIND[board[move & 255]]] * 256 - VALUES[KIND[board[move >> 8]]];
          }
        } else {
          const killer = this.killers[deep * 2];
          const other = this.killers[deep * 2 + 1];
          for (let i = 0; i < n; i++) {
            const move = list[i];
            ranks[i] =
              move === killer
                ? 1 << 29
                : move === other
                  ? 1 << 28
                  : history[(board[move >> 8] << 8) + (move & 255)];
          }
        }
      }

      let isRanked = true;
      for (let i = 0; i < n; i++) {
        const move: number = isRanked ? this.pick(list, ranks, i, n) : list[i];
        // Nothing is known of the ones after that
        if (ranks[i] === 0) isRanked = false;
        if (stage > 0 && move === first) continue;
        const cell = board[move >> 8];
        const mover = OWNER[cell];
        const isQuiet = board[move & 255] === EMPTY;
        if (isQuiet && isHopeless && best > -SURE) {
          able |= 1 << mover;
          best = Math.max(best, now + HOPELESS_MARGIN * depth);
          continue;
        }
        field.play(move);
        if (this.isLeftChecked(mover, deep)) {
          field.undo();
          continue;
        }
        able |= 1 << mover;
        this.noteChecks(deep + 1, mover);
        let score: number;
        if (tried === 0) {
          score = -this.search(!isMine, depth - 1, -beta, -alpha, deep + 1, false);
        } else {
          let less = 0;
          if (isQuiet && !isChecked && depth >= LATE_DEPTH && quiets >= LATE_FROM) {
            less = 1 + Math.floor((quiets - LATE_FROM) / LATE_STEP);
            if (depth > 5) less += 1;
            if (less > LATE_MOST) less = LATE_MOST;
            if (ranks[i] >= 1 << 28) less = 0;
          }
          score = -this.search(!isMine, depth - 1 - less, -alpha - 1, -alpha, deep + 1, false);
          if (less > 0 && score > alpha && !this.isStopped) {
            score = -this.search(!isMine, depth - 1, -alpha - 1, -alpha, deep + 1, false);
          }
          if (score > alpha && score < beta && !this.isStopped) {
            score = -this.search(!isMine, depth - 1, -beta, -alpha, deep + 1, false);
          }
        }
        field.undo();
        if (this.isStopped) return 0;
        tried += 1;
        if (isQuiet) quiets += 1;
        if (score > best) {
          best = score;
          bestMove = move;
          if (score > alpha) alpha = score;
          if (alpha >= beta) {
            if (isQuiet) this.praise(move, cell, depth, deep);
            break;
          }
        }
      }
    }

    // Nobody left a way to go on: mated, or stuck
    if (alpha < beta) {
      if (isMine) {
        if (able === 0) return this.fallen(me, deep);
      } else {
        for (let i = 0; i < rivals.length; i++) {
          if (able & (1 << rivals[i])) continue;
          const score = -this.fallen(rivals[i], deep);
          best = rivals.length > 1 && best > -SURE ? Math.min(best, score) : score;
        }
      }
    }

    const bound = best >= beta ? AT_LEAST : best <= startAlpha ? AT_MOST : EXACT;
    keys[slot] = keyB;
    moves[slot] = bestMove === NO_MOVE ? first : bestMove;
    scores[slot] = best;
    depths[slot] = depth * 4 + bound;
    return best;
  }

  /** Remembers a quiet move that was too good */
  private praise(move: number, cell: number, depth: number, deep: number): void {
    const { killers } = this;
    const { history } = this.memory;
    if (killers[deep * 2] !== move) {
      killers[deep * 2 + 1] = killers[deep * 2];
      killers[deep * 2] = move;
    }
    const at = (cell << 8) + (move & 255);
    history[at] += depth * depth;
    if (history[at] > 1 << 24) for (let i = 0; i < history.length; i++) history[i] >>= 4;
  }

  /** The worth for `me` of one of its moves */
  scoreOf(move: number, depth: number, alpha: number, beta: number): number {
    this.field.play(move);
    this.noteChecks(1, this.field.me);
    const score = -this.search(false, depth - 1, -beta, -alpha, 1, false);
    this.field.undo();
    return score;
  }

  /** Every legal move of `me`, in a fixed order */
  legalMoves(): number[] {
    const { field } = this;
    const { me } = field;
    const list = LISTS[0];
    const n = field.list(me, false, list, field.list(me, true, list, 0));
    const isSafe = (move: number) => {
      field.play(move);
      const isLeft = this.isLeftChecked(me, 0);
      field.undo();
      return !isLeft;
    };
    return list
      .slice(0, n)
      .filter(isSafe)
      .sort((a, b) => a - b);
  }
}

interface Choice {
  move: number;
  score: number;
}
interface Outlook extends Choice {
  depth: number;
  nodes: number;
  /** The moves that are nearly as good, best first */
  close: Choice[];
}

type Options = Pick<ThinkingOptions, 'random' | 'isPastDeadline'>;

/** Looks one turn further at a time, as far as the limits and the time allow */
function lookAhead(
  state: XiangqiState,
  limits: Limits,
  memory: Memory,
  { random, isPastDeadline }: Options,
  past: Set<number>,
  isLast = false
): Outlook {
  const { turn: me, seen } = state;
  const field = new Field(state.board, state.out, me, isLast);
  const search = new Search(field, limits.nodes, memory, isPastDeadline, past);

  const times = new Map<number, number>();
  seen.forEach(print => times.set(print, (times.get(print) ?? 0) + 1));
  // Only where something came up twice can a check be one too many
  const isRepeating = times.size < seen.length;
  const moves = isRepeating
    ? engine.legalActions(state, me).map(({ from, to }) => from * 256 + to)
    : search.legalMoves();
  const next = nextSide(state, me);
  const choices = moves.map(move => {
    field.play(move);
    const before =
      limits.repeat > 0 && seen.length > 1 ? (times.get(fingerprint(field.board, next)) ?? 0) : 0;
    const score = field.judge(false);
    field.undo();
    const chance = limits.noise > 0 ? Math.round(random() * limits.noise) : 0;
    return {
      move,
      score,
      extra: chance - (before === 1 ? limits.repeat : 0),
      isDraw: before > 1,
    };
  });
  choices.sort((a, b) => b.score - a.score || a.move - b.move);

  let reached = 0;
  let { score } = choices[0];
  let close: Choice[] = [];
  for (let depth = 1; depth < DEEPEST / 2; depth++) {
    const margin = depth <= MARGIN_DEPTH ? limits.margin : 0;
    search.isPatient = depth === 1;
    let best = -INFINITE;
    let bestAt = -1;
    for (let i = 0; i < choices.length; i++) {
      const { move, extra, isDraw } = choices[i];
      let found: number;
      if (isDraw) found = DRAW;
      else if (bestAt < 0) found = search.scoreOf(move, depth, -INFINITE, INFINITE) + extra;
      else {
        const least = best - margin - extra;
        found = search.scoreOf(move, depth, least, least + 1) + extra;
        if (found > best - margin && !search.isStopped) {
          found = search.scoreOf(move, depth, least, INFINITE) + extra;
        }
      }
      if (search.isStopped) break;
      choices[i].score = found;
      if (found > best) {
        best = found;
        bestAt = i;
      }
    }
    // The best move of last time goes first, so even a broken-off round can improve on it
    if (bestAt < 0) break;
    score = best;
    const [chosen] = choices.splice(bestAt, 1);
    choices.unshift(chosen);
    if (search.isStopped) break;
    reached = depth;
    if (margin > 0) {
      const good = choices.filter(choice => choice.score > best - margin || choice === chosen);
      close = good.map(choice => ({ move: choice.move, score: choice.score }));
      close.sort((a, b) => b.score - a.score);
    }
    if (best > SURE || best < -SURE || choices.length === 1) break;
  }
  return { move: choices[0].move, score, depth: reached, nodes: search.nodes, close };
}

const toAction = (move: number): XiangqiAction => ({ from: move >> 8, to: move & 255 });
const NOTHING = new Set<number>();
const more = (limits: Limits, scale: number): Limits => ({
  ...limits,
  nodes: limits.nodes * scale,
});

/**
 * With two rivals, looking further ahead on one's own soon stops helping, because they do not
 * play as one. So it takes the good moves one by one, thinks in the place of each rival what they
 * will do, and only then looks how it stands. All of it again with more thought while time is left.
 */
function thinkOfOthers(state: XiangqiState, options: Options, past: Set<number>): Thought {
  const { turn: me, sides } = state;
  const { isPastDeadline } = options;
  const used = new Set<number>();
  const memoryFor = (index: number) => {
    const memory = memoryOf(index);
    if (!used.has(index)) memory.forget();
    used.add(index);
    return memory;
  };
  let nodes = 0;
  let depth = 0;

  /** How it stands once everybody has answered a move */
  const standAfter = (move: number, scale: number): number => {
    let now = engine.apply(state, me, toAction(move));
    while (!now.result && !now.out[me] && now.turn !== me) {
      const { turn } = now;
      const answer = lookAhead(now, more(ANSWER, scale), memoryFor(turn), options, NOTHING);
      nodes += answer.nodes;
      now = engine.apply(now, turn, toAction(answer.move));
    }
    if (now.result)
      return now.result.winner === me ? MATE : now.result.winner === null ? DRAW : -MATE;
    if (now.out[me]) return -MATE;
    const limits = more(AFTERWARDS, scale);
    const after = lookAhead(now, limits, memoryFor(sides), options, NOTHING, true);
    nodes += after.nodes;
    return after.score;
  };

  let known = new Map<number, number>();
  let best: Choice | null = null;
  for (let scale = 1; ; scale *= 2) {
    const least = scale * (FIRST.nodes + CLOSE_ONES * ANSWER.nodes);
    if (best && (MOST_NODES - nodes < least || isPastDeadline())) break;
    const first = lookAhead(state, more(FIRST, scale), memoryFor(me), options, past);
    nodes += first.nodes;
    ({ depth } = first);
    if (first.close.length < 2 || Math.abs(first.score) > SURE) {
      best ??= first;
      if (first.depth > 0) best = first;
      break;
    }
    best ??= first;

    const found = new Map<number, number>();
    const close = first.close.slice(0, CLOSE_ONES);
    for (const { move, score } of close) {
      if (nodes >= MOST_NODES || isPastDeadline()) break;
      const value = (standAfter(move, scale) + score) / 2;
      if (isPastDeadline()) break; // Cut short, so it says little
      const before = known.get(move);
      found.set(move, before === undefined ? value : value * TRUST + before * (1 - TRUST));
    }
    // What there was no time for keeps its older worth
    if (found.size < close.length)
      known.forEach((value, move) => found.has(move) || found.set(move, value));
    if (found.size < 2) break;
    known = found;
    best = null;
    for (const [move, score] of known) if (!best || score > best.score) best = { move, score };
  }
  return { action: toAction(best!.move), depth, nodes, score: best!.score };
}

export interface Thought {
  action: XiangqiAction;
  depth: number;
  nodes: number;
  score: number;
}

export function thinkAsMaster(
  state: XiangqiState,
  me: number,
  options: Options & Partial<Pick<ThinkingOptions, 'recent'>>
): Thought {
  const past = new Set<number>();
  ((options.recent ?? []) as XiangqiState[]).forEach(({ turn, board }) => {
    if (turn === me) past.add(keyOf(board));
  });
  if (state.out.filter(isOut => !isOut).length > 2) return thinkOfOthers(state, options, past);
  const memory = memoryOf(me);
  memory.forget();
  const { move, ...rest } = lookAhead(state, ALONE, memory, options, past);
  return { action: toAction(move), ...rest };
}
