/**
 * How the master thinks. Like the hard computer it lets its rivals answer as one, whichever hurts
 * most, and ends every line with captures only. It gets much further in the same time: it plays on
 * one board without copying, follows doubtful moves less deeply, and tells how good a position is
 * by what it learned from games against itself.
 * Pure TypeScript - NO React dependencies
 */

import type { ThinkingOptions } from '../types';
import { EMPTY, XiangqiAction, XiangqiState, engine, fingerprint, nextSide } from './engine';
import { DEEPEST, Field, KIND, NO_MOVE, OWNER } from './field';

export const TUNING = {
  nodeBudget: 200000,
  captureDepth: 7,
  noise: 1,
  /** Somebody else will win, or nobody: worse than an even game */
  draw: -30,
  repeat: 40,
  passDepth: 2,
  passLess: 3,
  safeDepth: 3,
  safeMargin: 45,
  hopelessDepth: 2,
  hopelessMargin: 60,
  captureMargin: 40,
  lateFrom: 3,
  lateDepth: 3,
  lateStep: 10,
  lateMost: 3,
  tooMany: 0,
  extendTo: 24,
  extendMe: 1,
  extendRivals: 1,
  onlyChecked: 0,
  iir: 4,
  bonus: 200,
  malus: 100,
};
type Tuning = typeof TUNING;

/** Worth of each kind of piece: general, guard, elephant, horse, chariot, cannon, soldier */
const VALUES = [0, 22, 22, 90, 200, 96, 12];
const MATE = 100000;
const SURE = MATE / 2;
const INFINITE = MATE * 2;

/** What is remembered of positions seen: 4 numbers each */
const TABLE_SIZE = 1 << 16;
const [EXACT, AT_LEAST, AT_MOST] = [0, 1, 2];
const tableKeys = new Int32Array(TABLE_SIZE);
const tableMoves = new Int32Array(TABLE_SIZE);
const tableScores = new Int32Array(TABLE_SIZE);
const tableDepths = new Int32Array(TABLE_SIZE);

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
  /** How often a quiet move turned out strong, by piece and goal */
  private readonly history: number[] = new Array(64 * 256).fill(0);

  constructor(
    private readonly field: Field,
    private readonly tuning: Tuning,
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
    tableDepths.fill(-1);
  }

  private shouldStop(): boolean {
    this.nodes += 1;
    if (this.nodes > this.tuning.nodeBudget) this.isStopped = true;
    else if ((this.nodes & 63) === 0 && this.isPastDeadline()) this.isStopped = true;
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
    if (giver === field.me) return field.judgeWithout(side, field.me) + this.tuning.bonus - deep;
    return field.judgeWithout(side, other) - this.tuning.malus + deep;
  }

  /** Captures only; anyone may also decline */
  private captures(isMine: boolean, alpha: number, beta: number, deep: number, left: number): number {
    const { field, tuning } = this;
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
      if (now + worthTaken + tuning.captureMargin <= alpha) continue;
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
    const { field, tuning, rivals } = this;
    const { me, board } = field;
    const checks = this.checks[deep];
    let isChecked = false;
    if (isMine) isChecked = checks[me] === 1;
    else for (let i = 0; i < rivals.length; i++) if (checks[rivals[i]] === 1) isChecked = true;
    if (isChecked && deep < tuning.extendTo && (isMine ? tuning.extendMe : tuning.extendRivals)) {
      depth += 1;
    }
    if (depth <= 0) return this.captures(isMine, alpha, beta, deep, tuning.captureDepth);
    if (this.shouldStop()) return 0; // The caller throws this away
    if (deep >= DEEPEST) return isMine ? field.judge(true) : -field.judge(false);

    const keyA = field.keyA;
    const keyB = isMine ? field.keyB : field.keyB ^ 0x15555555;
    if (!isPassed) {
      for (let i = deep - 2; i >= 0; i -= 2) {
        if (this.pathA[i] === keyA && this.pathB[i] === keyB) return isMine ? tuning.draw : -tuning.draw;
      }
      if (this.past.size > 0 && this.past.has(keyA) && deep <= 4) {
        return isMine ? tuning.draw : -tuning.draw;
      }
    }
    this.pathA[deep] = keyA;
    this.pathB[deep] = keyB;

    const slot = keyA & (TABLE_SIZE - 1);
    let first = NO_MOVE;
    if (tableDepths[slot] >= 0 && tableKeys[slot] === keyB) {
      first = tableMoves[slot];
      const known = tableScores[slot];
      if (tableDepths[slot] >> 2 >= depth && known < SURE && known > -SURE) {
        const bound = tableDepths[slot] & 3;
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
        if (depth <= tuning.safeDepth && now - tuning.safeMargin * depth >= beta) return now;
        // Good enough even after passing the turn: then the real moves are as well
        if (depth >= tuning.passDepth && !isPassed && now >= beta) {
          const next = this.checks[deep + 1];
          for (let i = 0; i < checks.length; i++) next[i] = checks[i];
          const less = tuning.passLess + (depth > 6 ? 1 : 0);
          const score = -this.search(!isMine, depth - less, -beta, 1 - beta, deep + 1, true);
          if (this.isStopped) return 0;
          if (score >= beta) return score < SURE ? score : beta;
        }
      }
    }
    if (tuning.iir > 0 && first === NO_MOVE && depth >= tuning.iir) depth -= 1;

    const isHopeless =
      !isChecked &&
      depth <= tuning.hopelessDepth &&
      now + tuning.hopelessMargin * depth <= alpha &&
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
            if (tuning.onlyChecked && isChecked && checks[rivals[i]] === 0) continue;
            n = field.list(rivals[i], stage === 1, list, n);
          }
        }
        if (stage === 1) {
          for (let i = 0; i < n; i++) {
            const move = list[i];
            ranks[i] =
              VALUES[KIND[board[move & 255]]] * 256 - VALUES[KIND[board[move >> 8]]];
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
                  : this.history[(board[move >> 8] << 8) + (move & 255)];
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
        if (isQuiet && best > -SURE) {
          if (isHopeless || (tuning.tooMany > 0 && isNarrow && !isChecked && depth <= 3 && quiets > tuning.tooMany * depth * depth)) {
            able |= 1 << mover;
            const guess = now + tuning.hopelessMargin * depth;
            if (isHopeless && guess > best) best = guess;
            continue;
          }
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
          if (isQuiet && !isChecked && depth >= tuning.lateDepth && quiets >= tuning.lateFrom) {
            less = 1 + Math.floor((quiets - tuning.lateFrom) / tuning.lateStep);
            if (depth > 5) less += 1;
            if (less > tuning.lateMost) less = tuning.lateMost;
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
    if (alpha < beta && !(tuning.onlyChecked && isChecked)) {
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
    tableKeys[slot] = keyB;
    tableMoves[slot] = bestMove === NO_MOVE ? first : bestMove;
    tableScores[slot] = best;
    tableDepths[slot] = depth * 4 + bound;
    return best;
  }

  /** Remembers a quiet move that was too good */
  private praise(move: number, cell: number, depth: number, deep: number): void {
    const { killers, history } = this;
    if (killers[deep * 2] !== move) {
      killers[deep * 2 + 1] = killers[deep * 2];
      killers[deep * 2] = move;
    }
    const at = (cell << 8) + (move & 255);
    history[at] += depth * depth;
    if (history[at] > 1 << 24) for (let i = 0; i < history.length; i++) history[i] >>= 4;
  }

  /** The position after a move of `me` at the root, from -INFINITE to INFINITE for `me` */
  scoreOf(move: number, depth: number, alpha: number, beta: number): number {
    this.field.play(move);
    this.noteChecks(1, this.field.me);
    const score = -this.search(false, depth - 1, -beta, -alpha, 1, false);
    this.field.undo();
    return score;
  }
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
  { random, isPastDeadline, recent = [] }: Partial<ThinkingOptions> &
    Pick<ThinkingOptions, 'random' | 'isPastDeadline'>,
  tuning: Tuning = TUNING
): Thought {
  const field = new Field(state.board, state.out, me);
  const past = new Set<number>();
  (recent as XiangqiState[]).forEach(({ turn, board, out }) => {
    if (turn === me) past.add(new Field(board, out, me).keyA);
  });
  const search = new Search(field, tuning, isPastDeadline, past);

  const prints = new Map<number, number>();
  state.seen.forEach(print => prints.set(print, (prints.get(print) ?? 0) + 1));
  const next = nextSide(state, me);
  const choices = engine.legalActions(state, me).map(action => {
    const move = action.from * 256 + action.to;
    field.play(move);
    const times = prints.size > 1 ? (prints.get(fingerprint(field.board, next)) ?? 0) : 0;
    const score = field.judge(false);
    field.undo();
    const extra = Math.round(random() * tuning.noise) - (times === 1 ? tuning.repeat : 0);
    return { action, move, score, extra, isDraw: times > 1 };
  });
  choices.sort((a, b) => b.score - a.score || a.move - b.move);

  let reached = 0;
  let bestScore = choices[0].score;
  for (let depth = 1; depth < DEEPEST / 2; depth++) {
    let best = -INFINITE;
    let bestAt = -1;
    for (let i = 0; i < choices.length; i++) {
      const { move, extra, isDraw } = choices[i];
      let score: number;
      if (isDraw) score = tuning.draw;
      else if (bestAt < 0) score = search.scoreOf(move, depth, -INFINITE, INFINITE) + extra;
      else {
        score = search.scoreOf(move, depth, best - extra, best - extra + 1) + extra;
        if (score > best && !search.isStopped) {
          score = search.scoreOf(move, depth, best - extra, INFINITE) + extra;
        }
      }
      if (search.isStopped) break;
      if (score > best) {
        best = score;
        bestAt = i;
      }
    }
    // The best move of last time goes first, so even a broken-off round can improve on it
    if (bestAt < 0) break;
    bestScore = best;
    const [chosen] = choices.splice(bestAt, 1);
    choices.unshift(chosen);
    if (search.isStopped) break;
    reached = depth;
    if (best > SURE || best < -SURE || choices.length === 1) break;
  }
  return { action: choices[0].action, depth: reached, nodes: search.nodes, score: bestScore };
}
