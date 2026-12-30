/**
 * The board as the master plays through it in its head: moves are played and taken back without
 * copying anything, and what the net needs to know is only worked out for what changed.
 * Pure TypeScript - NO React dependencies
 *
 * A move is one number, `from * 256 + to`. Phones have no fast compiler for this, so plain loops
 * over plain lists of whole numbers take the place of tidier ways to write it.
 */

import {
  CANNON,
  CHARIOT,
  ELEPHANT,
  EMPTY,
  GENERAL,
  GUARD,
  HORSE,
  SOLDIER,
  homeOf,
  kindOf,
  ownerOf,
} from './engine';
import { getGeometry } from './geometry';
import { Mind, mindFor } from './mind';

export const NO_MOVE = -1;
/** Moves played ahead at the most */
export const DEEPEST = 60;
const CELLS = 64;
const POINTS = 256;
const NEAR = 1 << 8;
const EVERYWHERE = NEAR * 2 - 1;

const cells = Array.from({ length: CELLS }, (_, cell) => cell);
export const OWNER = cells.map(cell => (cell === EMPTY ? -1 : ownerOf(cell)));
export const KIND = cells.map(cell => (cell === EMPTY ? -1 : kindOf(cell)));
const HOME = cells.map(cell => (cell === EMPTY ? -1 : homeOf(cell)));

/** What the board looks like from each point, in flat lists */
interface Lines {
  /** For each line that leaves the point: its points, one after the other */
  rays: number[][][];
  /** Which of them come first on that line alone, see `Ray` */
  firsts: number[][];
  /** Leg and goal by turns */
  horse: number[][];
  horseInto: number[][];
  elephant: number[][];
  guard: number[][];
  general: number[][];
  soldier: number[][][];
  soldierInto: number[][][];
  /**
   * For a general on a point, what a move from or to another point can change: a bit for every
   * line that leads there, and NEAR where a horse or a soldier may come into it
   */
  touches: number[][];
}

const linesBySides = new Map<number, Lines>();

function linesFor(sides: number): Lines {
  const known = linesBySides.get(sides);
  if (known) return known;
  const geometry = getGeometry(sides);
  const flat = (jumps: { leg: number; to: number }[]) => jumps.flatMap(({ leg, to }) => [leg, to]);
  const all = Array.from({ length: geometry.points }, (_, at) => at);
  const lines: Lines = {
    rays: geometry.rays.map(rays => rays.map(({ points }) => points)),
    firsts: geometry.rays.map(rays => rays.map(({ from }) => from)),
    horse: geometry.horse.map(flat),
    horseInto: geometry.horseInto.map(flat),
    elephant: geometry.elephant.map(flat),
    guard: geometry.guard,
    general: geometry.general,
    soldier: geometry.soldier,
    soldierInto: geometry.soldierInto,
    touches: all.map(at => {
      const zone = all.map(() => 0);
      geometry.rays[at].forEach(({ points }, r) => points.forEach(to => (zone[to] |= 1 << r)));
      geometry.horseInto[at].forEach(({ leg, to }) => {
        zone[leg] |= NEAR;
        zone[to] |= NEAR;
      });
      geometry.soldierInto.forEach(into => into[at].forEach(from => (zone[from] |= NEAR)));
      return zone;
    }),
  };
  linesBySides.set(sides, lines);
  return lines;
}

/** Fixed pseudo-random numbers, two for every piece on every point */
const KEYS = (() => {
  let seed = 20261230;
  return Array.from({ length: CELLS * POINTS * 2 }, () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return (mixed ^ (mixed >>> 14)) & 0x3fffffff;
  });
})();

/** The first half of a position's number */
export const keyOf = (board: number[]): number =>
  board.reduce((key, cell, at) => (cell === EMPTY ? key : key ^ KEYS[(cell * POINTS + at) * 2]), 0);

export class Field {
  readonly board: number[];
  readonly sides: number;
  readonly out: boolean[];
  /** Where each side's general stands */
  readonly general: number[];
  /** How many moves have been played on it */
  ply = 0;
  /** Two halves of a number for the position */
  keyA = 0;
  keyB = 0;
  /** Pieces on the board */
  count = 0;

  private readonly lines: Lines;
  private readonly mind: Mind;
  /** Points each side has a piece on, and where in that list a point stands */
  private readonly places: number[][];
  private readonly placeOf: number[];
  /** Moves played, and what they took */
  private readonly played: number[] = new Array(DEEPEST + 1).fill(0);
  private readonly taken: number[] = new Array(DEEPEST + 1).fill(0);
  /** Up to which move the mind has followed */
  private followed = 0;

  constructor(
    board: number[],
    out: boolean[],
    readonly me: number,
    /** Has the last word, see `learnedFor` */
    isLast = false
  ) {
    this.board = [...board];
    this.out = [...out];
    this.sides = out.length;
    this.lines = linesFor(this.sides);
    this.general = out.map(() => -1);
    this.places = out.map(() => []);
    this.placeOf = board.map(() => 0);
    board.forEach((cell, at) => {
      if (cell === EMPTY) return;
      const owner = OWNER[cell];
      this.placeOf[at] = this.places[owner].length;
      this.places[owner].push(at);
      this.keyA ^= KEYS[(cell * POINTS + at) * 2];
      this.keyB ^= KEYS[(cell * POINTS + at) * 2 + 1];
      this.count += 1;
      if (KIND[cell] === GENERAL) this.general[owner] = at;
    });
    const rivals = out.filter(isOut => !isOut).length - 1;
    this.mind = mindFor(this.sides, me, rivals, isLast);
    this.mind.lookAt(this.board, 0);
  }

  play(move: number): void {
    const { board, placeOf } = this;
    const from = move >> 8;
    const to = move & 255;
    const cell = board[from];
    const owner = OWNER[cell];
    const taken = board[to];
    this.ply += 1;
    this.played[this.ply] = move;
    this.taken[this.ply] = taken;
    let key = ((cell << 8) + from) << 1;
    this.keyA ^= KEYS[key];
    this.keyB ^= KEYS[key + 1];
    key = ((cell << 8) + to) << 1;
    this.keyA ^= KEYS[key];
    this.keyB ^= KEYS[key + 1];
    if (taken !== EMPTY) {
      key = ((taken << 8) + to) << 1;
      this.keyA ^= KEYS[key];
      this.keyB ^= KEYS[key + 1];
      const list = this.places[OWNER[taken]];
      const last = list.pop()!;
      const place = placeOf[to];
      if (last !== to) {
        list[place] = last;
        placeOf[last] = place;
      }
      this.count -= 1;
    }
    board[from] = EMPTY;
    board[to] = cell;
    const place = placeOf[from];
    this.places[owner][place] = to;
    placeOf[to] = place;
    if (KIND[cell] === GENERAL) this.general[owner] = to;
  }

  undo(): void {
    const { board, placeOf } = this;
    const move = this.played[this.ply];
    const taken = this.taken[this.ply];
    this.ply -= 1;
    if (this.followed > this.ply) this.followed = this.ply;
    const from = move >> 8;
    const to = move & 255;
    const cell = board[to];
    const owner = OWNER[cell];
    let key = ((cell << 8) + from) << 1;
    this.keyA ^= KEYS[key];
    this.keyB ^= KEYS[key + 1];
    key = ((cell << 8) + to) << 1;
    this.keyA ^= KEYS[key];
    this.keyB ^= KEYS[key + 1];
    board[from] = cell;
    board[to] = taken;
    const place = placeOf[to];
    this.places[owner][place] = from;
    placeOf[from] = place;
    if (KIND[cell] === GENERAL) this.general[owner] = from;
    if (taken !== EMPTY) {
      key = ((taken << 8) + to) << 1;
      this.keyA ^= KEYS[key];
      this.keyB ^= KEYS[key + 1];
      const list = this.places[OWNER[taken]];
      placeOf[to] = list.length;
      list.push(to);
      this.count += 1;
    }
  }

  /** How good it is for `me`, who may be the one to move */
  judge(isMine: boolean): number {
    const { mind, ply } = this;
    for (let at = this.followed + 1; at <= ply; at++) {
      const move = this.played[at];
      const to = move & 255;
      // A piece that moved on since then: look for what it was
      let cell = this.board[to];
      if (at < ply) cell = this.moverAt(at);
      mind.follow(at, cell, move >> 8, to, this.taken[at]);
    }
    this.followed = ply;
    return mind.judge(ply, isMine, this.count);
  }

  /** What was moved by an earlier one of the moves played */
  private moverAt(at: number): number {
    let where = this.played[at] & 255;
    for (let i = at + 1; i <= this.ply; i++) {
      const move = this.played[i];
      if (move >> 8 === where) where = move & 255;
      else if ((move & 255) === where) return this.taken[i];
    }
    return this.board[where];
  }

  /** The same once a side is out and its pieces belong to another */
  judgeWithout(side: number, heir: number): number {
    const { mind } = this;
    const board = this.board.map(cell => {
      if (cell === EMPTY || OWNER[cell] !== side) return cell;
      return KIND[cell] === GENERAL ? EMPTY : cell + (heir - side) * 21;
    });
    mind.lookAt(board, DEEPEST + 1);
    return mind.judge(DEEPEST + 1, false, this.count - 1);
  }

  /** After a move, is a side in check that was in none before it? */
  isNewlyChecked(side: number): boolean {
    const general = this.general[side];
    const move = this.played[this.ply];
    const to = move & 255;
    if (to === general) return this.checkerOf(side) >= 0;
    const zone = this.lines.touches[general];
    const touched = zone[move >> 8] | zone[to];
    return touched !== 0 && this.findChecker(side, touched) >= 0;
  }

  /** The first side found giving check, or -1 */
  checkerOf(side: number): number {
    return this.findChecker(side, EVERYWHERE);
  }

  /** The same, looking only along some of the lines */
  private findChecker(side: number, where: number): number {
    const { board, lines } = this;
    const point = this.general[side];
    const rays = lines.rays[point];
    for (let r = 0; r < rays.length; r++) {
      if ((where & (1 << r)) === 0) continue;
      const points = rays[r];
      const { length } = points;
      let i = 0;
      while (i < length && board[points[i]] === EMPTY) i++;
      if (i === length) continue;
      let cell = board[points[i]];
      const kind = KIND[cell];
      if ((kind === CHARIOT || kind === GENERAL) && OWNER[cell] !== side) return OWNER[cell];
      i++;
      while (i < length && board[points[i]] === EMPTY) i++;
      if (i === length) continue;
      cell = board[points[i]];
      if (KIND[cell] === CANNON && OWNER[cell] !== side) return OWNER[cell];
    }
    if ((where & NEAR) === 0) return -1;
    const jumps = lines.horseInto[point];
    for (let j = 0; j < jumps.length; j += 2) {
      const cell = board[jumps[j + 1]];
      if (cell === EMPTY || KIND[cell] !== HORSE || OWNER[cell] === side) continue;
      if (board[jumps[j]] === EMPTY) return OWNER[cell];
    }
    for (let home = 0; home < this.sides; home++) {
      const steps = lines.soldierInto[home][point];
      for (let s = 0; s < steps.length; s++) {
        const cell = board[steps[s]];
        if (cell === EMPTY || KIND[cell] !== SOLDIER || OWNER[cell] === side) continue;
        if (HOME[cell] === home) return OWNER[cell];
      }
    }
    return -1;
  }

  /** Can what stands on a point be taken: by `me`, or else by any other side? */
  isGuarded(point: number, byMe: boolean): boolean {
    const { board, lines, me } = this;
    const rays = lines.rays[point];
    const firsts = lines.firsts[point];
    for (let r = 0; r < rays.length; r++) {
      const points = rays[r];
      const first = firsts[r];
      let isScreened = false;
      for (let i = 0; i < points.length; i++) {
        const cell = board[points[i]];
        if (cell === EMPTY) continue;
        const kind = KIND[cell];
        if (i >= first && kind === (isScreened ? CANNON : CHARIOT)) {
          if ((OWNER[cell] === me) === byMe) return true;
        }
        if (isScreened) break;
        isScreened = true;
      }
    }
    const jumps = lines.horseInto[point];
    for (let j = 0; j < jumps.length; j += 2) {
      const cell = board[jumps[j + 1]];
      if (cell === EMPTY || KIND[cell] !== HORSE || board[jumps[j]] !== EMPTY) continue;
      if ((OWNER[cell] === me) === byMe) return true;
    }
    for (let home = 0; home < this.sides; home++) {
      const steps = lines.soldierInto[home][point];
      for (let s = 0; s < steps.length; s++) {
        const cell = board[steps[s]];
        if (cell === EMPTY || KIND[cell] !== SOLDIER || HOME[cell] !== home) continue;
        if ((OWNER[cell] === me) === byMe) return true;
      }
    }
    const leaps = lines.elephant[point];
    for (let j = 0; j < leaps.length; j += 2) {
      const cell = board[leaps[j + 1]];
      if (cell === EMPTY || KIND[cell] !== ELEPHANT || board[leaps[j]] !== EMPTY) continue;
      if ((OWNER[cell] === me) === byMe) return true;
    }
    const slants = lines.guard[point];
    for (let s = 0; s < slants.length; s++) {
      const cell = board[slants[s]];
      if (cell !== EMPTY && KIND[cell] === GUARD && (OWNER[cell] === me) === byMe) return true;
    }
    const steps = lines.general[point];
    for (let s = 0; s < steps.length; s++) {
      const cell = board[steps[s]];
      if (cell !== EMPTY && KIND[cell] === GENERAL && (OWNER[cell] === me) === byMe) return true;
    }
    return false;
  }

  /**
   * Writes the captures of a side into a list from `n` on, or else its other moves, and tells how
   * long the list is then. Does not look at the general's safety. Generals are never taken.
   */
  list(side: number, isCapture: boolean, into: number[], n: number): number {
    const { board, lines } = this;
    const own = this.places[side];
    for (let p = 0; p < own.length; p++) {
      const from = own[p];
      const cell = board[from];
      const kind = KIND[cell];
      const start = from << 8;
      if (kind === CHARIOT || kind === CANNON) {
        const rays = lines.rays[from];
        const firsts = lines.firsts[from];
        for (let r = 0; r < rays.length; r++) {
          const points = rays[r];
          const first = firsts[r];
          const { length } = points;
          let i = 0;
          if (isCapture) {
            while (i < length && board[points[i]] === EMPTY) i++;
            if (kind === CANNON) {
              i++;
              while (i < length && board[points[i]] === EMPTY) i++;
            }
            if (i >= length || i < first) continue;
            const target = board[points[i]];
            if (OWNER[target] !== side && KIND[target] !== GENERAL) into[n++] = start + points[i];
          } else {
            for (; i < length && board[points[i]] === EMPTY; i++) {
              if (i >= first) into[n++] = start + points[i];
            }
          }
        }
      } else if (kind === HORSE || kind === ELEPHANT) {
        const jumps = kind === HORSE ? lines.horse[from] : lines.elephant[from];
        for (let j = 0; j < jumps.length; j += 2) {
          const to = jumps[j + 1];
          const target = board[to];
          if (isCapture) {
            if (target === EMPTY || OWNER[target] === side || KIND[target] === GENERAL) continue;
          } else if (target !== EMPTY) continue;
          if (board[jumps[j]] === EMPTY) into[n++] = start + to;
        }
      } else {
        const steps =
          kind === GENERAL
            ? lines.general[from]
            : kind === GUARD
              ? lines.guard[from]
              : lines.soldier[HOME[cell]][from];
        for (let s = 0; s < steps.length; s++) {
          const to = steps[s];
          const target = board[to];
          if (isCapture) {
            if (target === EMPTY || OWNER[target] === side || KIND[target] === GENERAL) continue;
          } else if (target !== EMPTY) continue;
          into[n++] = start + to;
        }
      }
    }
    return n;
  }
}
