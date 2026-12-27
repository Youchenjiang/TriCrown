import { ArmyState, NOBODY, engine } from '../../../src/games/three-luzhanqi/engine';
import { ARMY_SIZE, mapFor, nodeAt } from '../../../src/games/three-luzhanqi/map';
import { createRandom } from '../checkGame';

/** Everybody set up with the first setup offered */
export function startedGame(seed = 1, sides = 3): ArmyState {
  let state = engine.start(sides, createRandom(seed));
  for (let side = 0; side < sides; side++) {
    state = engine.apply(state, side, engine.legalActions(state, side)[0]);
  }
  return state;
}

/** 25 pieces of each kind, in the order they are used up by `placed` */
const ARMY = '1233445566777888999BBMMMF';

/**
 * A position with only the named pieces on the board, such as { '0:0,2': '1' }: side 0 has its
 * commander in row 0, column 2 of its own ground. A key may also be 'side@node' for any point.
 */
export function placed(pieces: Record<string, string>, turn = 0, sides = 3): ArmyState {
  const all = Array.from({ length: sides }, (_, side) => side);
  const used = all.map(() => new Set<number>());
  const board = Array.from({ length: mapFor(sides).nodes }, () => NOBODY);
  for (const [key, kind] of Object.entries(pieces)) {
    const side = Number(key[0]);
    const slot = [...ARMY].findIndex((k, i) => k === kind && !used[side].has(i));
    used[side].add(slot);
    const [row, col] = key.slice(2).split(',').map(Number);
    board[key[1] === '@' ? row : nodeAt(side, row, col)] = side * ARMY_SIZE + slot;
  }
  return {
    offers: all.map(() => []),
    armies: all.map(() => ARMY),
    board,
    turn,
    out: all.map(() => false),
    taken: all.map(() => 0),
    quiet: 0,
    clashes: [],
    last: null,
    end: null,
  };
}
