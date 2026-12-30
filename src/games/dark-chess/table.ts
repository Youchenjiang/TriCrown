/**
 * Dark chess as the master sees it: plain numbers, quick to copy. It knows which pieces are still
 * face down, as everybody does, but there is no place in here for where they lie.
 */

import { TYPES_IN_ORDER } from './order';
import type { Match } from '../../core/types';

/** A place holds EMPTY, HIDDEN, or FIRST + kind */
export const EMPTY = 0;
export const HIDDEN = 1;
export const FIRST = 2;

const KING = 0;
const GUARD = 1;
const MINISTER = 2;
const ROOK = 3;
const HORSE = 4;
const CANNON = 5;
const PAWN = 6;

/** The board and the pieces of one way to play */
export interface Rules {
  rows: number;
  cols: number;
  sides: number;
  /** Kinds of piece: whose, and of which type, sides in the order they play */
  sideOf: number[];
  typeOf: number[];
  /** How many of each kind there are */
  counts: number[];
  /** Ranks count, and captures decide nothing in the end */
  isClassic: boolean;
  rays: number[][][];
  /** Places one jump away, by type, for those that do not slide */
  jumps: number[][][];
}

const STRAIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAGONAL = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function layOut(isClassic: boolean, armies: number[][]): Rules {
  const [rows, cols] = isClassic ? [8, 4] : [9, 5];
  const places = Array.from({ length: rows * cols }, (_, i) => i);
  const at = (place: number, down: number, right: number) => {
    const row = Math.floor(place / cols) + down;
    const col = (place % cols) + right;
    return row >= 0 && row < rows && col >= 0 && col < cols ? row * cols + col : -1;
  };
  const jumpsBy = (steps: number[][]) =>
    places.map(place => steps.map(([d, r]) => at(place, d, r)).filter(to => to >= 0));
  const byType = Array.from({ length: PAWN + 1 }, () => jumpsBy(STRAIGHT));
  if (!isClassic) {
    byType[GUARD] = jumpsBy(DIAGONAL);
    byType[MINISTER] = jumpsBy(DIAGONAL.map(([d, r]) => [2 * d, 2 * r]));
    byType[HORSE] = jumpsBy(
      DIAGONAL.flatMap(([d, r]) => [
        [2 * d, r],
        [d, 2 * r],
      ])
    );
  }
  const kinds = armies.flatMap((army, side) =>
    army.flatMap((count, type) => (count > 0 ? [{ side, type, count }] : []))
  );
  return {
    rows,
    cols,
    sides: armies.length,
    sideOf: kinds.map(({ side }) => side),
    typeOf: kinds.map(({ type }) => type),
    counts: kinds.map(({ count }) => count),
    isClassic,
    rays: places.map(place =>
      STRAIGHT.map(([d, r]) => {
        const ray: number[] = [];
        for (let to = at(place, d, r); to >= 0; to = at(to, d, r)) ray.push(to);
        return ray;
      })
    ),
    jumps: byType,
  };
}

const ADVISORS = [0, 2, 2, 2, 2, 2, 0];
const WHOLE_SET = [1, 2, 2, 2, 2, 2, 5];
export const THREE_KINGDOMS = layOut(false, [[2, 0, 0, 0, 0, 0, 10], ADVISORS, ADVISORS]);
export const CLASSIC = layOut(true, [WHOLE_SET, WHOLE_SET]);

export interface Table {
  rules: Rules;
  cells: Int8Array;
  /** How many of each kind are still face down, and of all together */
  pool: Int8Array;
  hidden: number;
  /** By side: pieces on the board, face-down ones included; pieces taken; still playing */
  left: number[];
  taken: number[];
  isIn: boolean[];
  turn: number;
  /** Actions without a capture until the game ends */
  count: number;
  isOver: boolean;
  /** -1 for a draw */
  winner: number;
}

export const COUNT_START = 60;

export const copyOf = (table: Table): Table => ({
  ...table,
  cells: new Int8Array(table.cells),
  pool: new Int8Array(table.pool),
  left: [...table.left],
  taken: [...table.taken],
  isIn: [...table.isIn],
});

/** Copy into a table that is there already, which is quicker */
export function copyTo(from: Table, to: Table): void {
  to.cells.set(from.cells);
  to.pool.set(from.pool);
  for (let side = 0; side < from.left.length; side++) {
    to.left[side] = from.left[side];
    to.taken[side] = from.taken[side];
    to.isIn[side] = from.isIn[side];
  }
  to.hidden = from.hidden;
  to.turn = from.turn;
  to.count = from.count;
  to.isOver = from.isOver;
  to.winner = from.winner;
}

export function canTake(attacker: number, target: number): boolean {
  if (attacker === CANNON) return true;
  if (attacker === KING) return target !== PAWN;
  if (attacker === PAWN && target === KING) return true;
  return attacker <= target;
}

/**
 * Tells `visit` about every place the piece on `from` can go to, with what stands there. It ends
 * early once `visit` answers true. With `guards`, also about pieces of its own side that it could
 * take if they were a rival's.
 */
export function eachMove(
  { rules, cells }: Pick<Table, 'rules' | 'cells'>,
  from: number,
  visit: (to: number, target: number) => boolean | void,
  guards = false
): void {
  const { sideOf, typeOf, isClassic } = rules;
  const kind = cells[from] - FIRST;
  const side = sideOf[kind];
  const type = typeOf[kind];
  const counts = (cell: number) => cell >= FIRST && (guards || sideOf[cell - FIRST] !== side);

  if (type === CANNON) {
    for (const ray of rules.rays[from]) {
      let i = 0;
      while (i < ray.length && cells[ray[i]] === EMPTY) {
        if ((i === 0 || !isClassic) && visit(ray[i], EMPTY)) return;
        i++;
      }
      i++;
      while (i < ray.length && cells[ray[i]] === EMPTY) i++;
      if (i < ray.length && counts(cells[ray[i]]) && visit(ray[i], cells[ray[i]])) return;
    }
    return;
  }
  if (!isClassic && (type === KING || type === ROOK)) {
    for (const ray of rules.rays[from]) {
      for (const to of ray) {
        const target = cells[to];
        if ((target === EMPTY || counts(target)) && visit(to, target)) return;
        if (target !== EMPTY) break;
      }
    }
    return;
  }
  for (const to of rules.jumps[type][from]) {
    const target = cells[to];
    if (target === EMPTY) {
      if (visit(to, EMPTY)) return;
    } else if (
      counts(target) &&
      (!isClassic || sideOf[target - FIRST] === side || canTake(type, typeOf[target - FIRST]))
    ) {
      if (visit(to, target)) return;
    }
  }
}

function canAct(table: Table, side: number): boolean {
  if (table.hidden > 0) return true;
  let can = false;
  for (let from = 0; from < table.cells.length && !can; from++) {
    const cell = table.cells[from];
    if (cell >= FIRST && table.rules.sideOf[cell - FIRST] === side) {
      eachMove(table, from, () => (can = true));
    }
  }
  return can;
}

/** The only side left, or -1 while there are more */
function lastOne(table: Table): number {
  return table.isIn.filter(Boolean).length === 1 ? table.isIn.indexOf(true) : -1;
}

function end(table: Table, winner: number): void {
  table.isOver = true;
  table.winner = winner;
}

/** After the board has changed: is it over, and whose turn is it? */
function finish(table: Table): void {
  const { rules, isIn, taken } = table;
  if (lastOne(table) >= 0) return end(table, lastOne(table));
  if (table.count <= 0) {
    if (rules.isClassic) return end(table, -1);
    const most = Math.max(...taken.filter((_, side) => isIn[side]));
    const leaders = taken.flatMap((count, side) => (isIn[side] && count === most ? [side] : []));
    return end(table, leaders.length === 1 ? leaders[0] : -1);
  }
  for (;;) {
    do table.turn = (table.turn + 1) % rules.sides;
    while (!isIn[table.turn]);
    if (canAct(table, table.turn)) return;
    isIn[table.turn] = false; // Nothing to play: out, but the pieces stay where they are
    if (lastOne(table) >= 0) return end(table, lastOne(table));
  }
}

export function playMove(table: Table, from: number, to: number): void {
  const { cells, rules } = table;
  const target = cells[to];
  cells[to] = cells[from];
  cells[from] = EMPTY;
  if (target === EMPTY) {
    table.count -= 1;
  } else {
    const side = rules.sideOf[target - FIRST];
    table.taken[rules.sideOf[cells[to] - FIRST]] += 1;
    table.count = COUNT_START;
    table.left[side] -= 1;
    if (table.left[side] === 0) table.isIn[side] = false;
  }
  finish(table);
}

/** A piece is turned over and shows this kind */
export function playFlip(table: Table, place: number, kind: number): void {
  table.cells[place] = FIRST + kind;
  table.pool[kind] -= 1;
  table.hidden -= 1;
  table.count -= 1;
  finish(table);
}

/** Somebody turns over a piece that nobody looks at: what the others can expect of a flip */
export function playUnseen(table: Table): void {
  table.count -= 1;
  finish(table);
}

/** Ids of the sides in the order they play, the one with the generals first */
const sidesOf = ({ mode, playerFactionMap }: Match): string[] => {
  const ids = Array.from({ length: mode.playerCount }, (_, player) => playerFactionMap[player]!);
  const first = Math.max(0, ids.indexOf('team-a'));
  return [...ids.slice(first), ...ids.slice(0, first)];
};

/**
 * What everybody can see of a match once all have a side. Where a piece is face down, only that
 * is noted, and its kind goes to the pool.
 */
export function readTable(match: Match): { table: Table; sides: string[] } {
  const rules = match.mode.id === 'classic' ? CLASSIC : THREE_KINGDOMS;
  const sides = sidesOf(match);
  const pool = new Int8Array(rules.counts.length);
  const left = sides.map(() => 0);
  const cells = Int8Array.from(match.board, piece => {
    if (piece === null) return EMPTY;
    const side = sides.indexOf(piece.factionId);
    const type = TYPES_IN_ORDER.indexOf(piece.type);
    const kind = rules.sideOf.findIndex((s, k) => s === side && rules.typeOf[k] === type);
    left[side] += 1;
    if (piece.isRevealed) return FIRST + kind;
    pool[kind] += 1;
    return HIDDEN;
  });
  const table: Table = {
    rules,
    cells,
    pool,
    hidden: pool.reduce((sum, count) => sum + count, 0),
    left,
    taken: sides.map(id => match.capturedByFaction[id].length),
    isIn: sides.map(id => match.activeFactions.includes(id)),
    turn: sides.indexOf(match.playerFactionMap[match.currentPlayerIndex]!),
    // Games from before the count have none
    count: match.movesWithoutCapture ?? COUNT_START,
    isOver: false,
    winner: -1,
  };
  return { table, sides };
}
