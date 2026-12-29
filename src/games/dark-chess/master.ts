/**
 * How the master of dark chess thinks: it looks at every action, tells by what it learned who
 * will win from there, and goes on along the most promising lines for as long as there is time.
 * Everybody in those lines plays for themselves.
 *
 * Nobody knows what lies face down, and neither does the master: a flip is worth the average over
 * everything that is still hidden.
 */

import type { Action, Match } from '../../core/types';
import { ComputerOptions, chooseComputerAction } from '../../core/ComputerPlayer';
import { mindFor } from './mind';
import {
  EMPTY,
  FIRST,
  HIDDEN,
  Table,
  copyOf,
  copyTo,
  eachMove,
  playFlip,
  playMove,
  playUnseen,
  readTable,
} from './table';

/** Lines it follows at most; a quick phone gets that far, a slow one stops when time is up */
const LINES = 160;
/** How curious it is about actions that did not look best at first */
const CURIOSITY = 0.5;
/** How much worse an action may look, as a chance to win, and still be tried soon */
const NARROWNESS = 0.025;
/** What the first look counts for, next to each line that was followed */
const FIRST_LOOK = 0.5;
/** Taken off what was found along few lines, for that may be luck */
const DOUBT = 0.05;
/** What a draw is worth, with 1 for a win */
const DRAWN = { two: 0.4, three: 0.2 };
/** What the other computer's win is worth while two of them play for the team */
const PARTNER_WIN = 0.8;
/** Chance per turn that a computer plays for the team; always leaves no way to win */
const TEAM_CHANCE = 0.7;

/** Somebody turns over a piece, somewhere */
const ANY_FLIP = -1;

/** Something that can be done in a position */
interface Choice {
  /** From where to where, or a piece that is turned over where both are the same */
  from: number;
  to: number;
  /** What it seemed worth at once, for each side */
  first: number[];
  /** How soon it is tried, against the others */
  hope: number;
  times: number;
  sums: number[];
  /** What comes after it, by the kind that shows; just one for a move */
  next: (Spot | undefined)[];
}

interface Spot {
  table: Table;
  choices: Choice[];
  times: number;
}

class Search {
  private readonly mind;
  private readonly scratch: Table;

  constructor(
    private readonly root: Table,
    private readonly random: () => number,
    /** Side that two computers go for, or -1 */
    private readonly target: number,
    /** What lies face down, by place, for a computer that is allowed to peek */
    private readonly peeked: number[] | null
  ) {
    this.mind = mindFor(root.rules);
    this.scratch = copyOf(root);
  }

  /** What a position is worth to each side */
  private worthOf(table: Table): number[] {
    const chances = this.mind.foresee(table);
    const { sides } = table.rules;
    const drawn = chances[sides] * (sides === 2 ? DRAWN.two : DRAWN.three);
    return Array.from({ length: sides }, (_, side) => {
      const own = chances[side] + drawn;
      if (this.target < 0 || side === this.target) return own;
      const partner = sides - side - this.target;
      return own + PARTNER_WIN * chances[partner];
    });
  }

  /** What it is worth to turn over the piece here, on average */
  private judgeFlip(table: Table, place: number): number[] {
    const { scratch } = this;
    const total = table.left.map(() => 0);
    const add = (kind: number, part: number) => {
      copyTo(table, scratch);
      playFlip(scratch, place, kind);
      this.worthOf(scratch).forEach((worth, side) => (total[side] += part * worth));
    };
    if (this.peeked) {
      add(this.peeked[place], 1);
      return total;
    }
    table.pool.forEach((count, kind) => {
      if (count > 0) add(kind, count / table.hidden);
    });
    return total;
  }

  /** Everything the side to play can do. Further on, all flips count as one that nobody sees. */
  expand(table: Table, isRoot: boolean): Spot {
    const { scratch } = this;
    const { cells, turn, rules } = table;
    const choices: Choice[] = [];
    const add = (from: number, to: number, first: number[]) =>
      choices.push({ from, to, first, hope: 0, times: 0, sums: first.map(() => 0), next: [] });

    // Most of what follows differs little from this
    copyTo(table, scratch);
    playUnseen(scratch);
    if (!scratch.isOver) this.mind.remember(scratch);
    if (table.hidden > 0 && !isRoot) add(ANY_FLIP, ANY_FLIP, this.worthOf(scratch));

    for (let from = 0; from < cells.length; from++) {
      const cell = cells[from];
      if (cell === HIDDEN && isRoot) add(from, from, this.judgeFlip(table, from));
      if (cell < FIRST || rules.sideOf[cell - FIRST] !== turn) continue;
      eachMove(table, from, to => {
        copyTo(table, scratch);
        playMove(scratch, from, to);
        add(from, to, this.worthOf(scratch));
      });
    }

    const most = Math.max(...choices.map(({ first }) => first[turn]));
    let total = 0;
    for (const choice of choices) {
      choice.hope = Math.exp((choice.first[turn] - most) / NARROWNESS);
      total += choice.hope;
    }
    for (const choice of choices) choice.hope /= total;
    return { table, choices, times: 0 };
  }

  /** A kind that may lie face down here */
  private draw({ pool, hidden }: Table, place: number): number {
    if (this.peeked) return this.peeked[place];
    let left = Math.floor(this.random() * hidden);
    return pool.findIndex(count => (left -= count) < 0);
  }

  /** Follow one line until something new, and tell everything along it what came out */
  follow(spot: Spot): number[] {
    const { turn } = spot.table;
    const urge = CURIOSITY * Math.sqrt(spot.times + 1);
    let choice = spot.choices[0];
    let most = -Infinity;
    for (const one of spot.choices) {
      const found = (one.sums[turn] + FIRST_LOOK * one.first[turn]) / (one.times + FIRST_LOOK);
      const value = found + (urge * one.hope) / (1 + one.times);
      if (value > most) {
        most = value;
        choice = one;
      }
    }

    const { from, to } = choice;
    const kind = from === to && from !== ANY_FLIP ? this.draw(spot.table, from) : 0;
    const next = choice.next[kind];
    let worth: number[];
    if (next) {
      worth = this.follow(next);
    } else {
      const table = copyOf(spot.table);
      if (from === ANY_FLIP) playUnseen(table);
      else if (from === to) playFlip(table, from, kind);
      else playMove(table, from, to);
      if (table.isOver) {
        worth = this.worthOf(table);
      } else {
        const after = this.expand(table, false);
        choice.next[kind] = after;
        worth = after.choices.reduce((best, one) =>
          one.first[table.turn] > best.first[table.turn] ? one : best
        ).first;
      }
    }
    spot.times += 1;
    choice.times += 1;
    worth.forEach((value, side) => (choice.sums[side] += value));
    return worth;
  }

  choose(isPastDeadline: () => boolean): Choice {
    const spot = this.expand(this.root, true);
    const { turn } = this.root;
    if (spot.choices.length > 1) {
      for (let line = 0; line < LINES && !isPastDeadline(); line++) this.follow(spot);
    }
    const valueOf = ({ first, sums, times }: Choice) =>
      times === 0
        ? first[turn] - (spot.times > 0 ? 2 : 0) // Never tried, for others looked better
        : (sums[turn] + FIRST_LOOK * first[turn]) / (times + FIRST_LOOK) - DOUBT / Math.sqrt(times);
    return spot.choices.reduce((best, one) => (valueOf(one) > valueOf(best) ? one : best));
  }
}

/** The kinds of what lies face down, by place: only for computers that are allowed to peek */
function peek(match: Match): number[] {
  const everything = { ...match, board: match.board.map(p => p && { ...p, isRevealed: true }) };
  return Array.from(readTable(everything).table.cells, cell => Math.max(EMPTY, cell - FIRST));
}

/** What the master does for the player whose turn it is */
export function chooseMasterAction(match: Match, options: ComputerOptions = {}): Action {
  // Until everybody has a side there is little to think about
  if (Object.values(match.playerFactionMap).includes(null)) {
    return chooseComputerAction(match, 'hard', options);
  }
  const { random = Math.random, isPastDeadline = () => false } = options;
  const { targetFactionId = null, peeks = false } = options;
  const { table, sides } = readTable(match);
  const canTeamUp = targetFactionId !== null && match.activeFactions.length > 2;
  const target = canTeamUp && random() < TEAM_CHANCE ? sides.indexOf(targetFactionId) : -1;
  const search = new Search(table, random, target, peeks ? peek(match) : null);
  const { from, to } = search.choose(isPastDeadline);
  if (from === to) return { type: 'flip', pieceIndex: from };
  const type = match.board[to] === null ? 'move' : 'capture';
  return { type, fromIndex: from, toIndex: to };
}
