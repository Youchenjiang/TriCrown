/**
 * The master of army chess: goes by what its side can see, and by nothing else
 */

import armyChess from '../../../src/games/three-luzhanqi';
import { ArmyAction, ArmyState, NOBODY, engine } from '../../../src/games/three-luzhanqi/engine';
import { ARMY_SIZE } from '../../../src/games/three-luzhanqi/map';
import { judgeMove, readKnowledge } from '../../../src/games/three-luzhanqi/master';
import { mindFor } from '../../../src/games/three-luzhanqi/mind';
import { isLayoutLegal } from '../../../src/games/three-luzhanqi/pieces';
import { createRandom } from '../checkGame';
import { placed, startedGame } from './helpers';

const never = () => false;

/** Asked like the app does, but with the whole state at hand to see whether it peeks */
function choose(state: ArmyState, player = state.turn, isPastDeadline = never): ArmyAction {
  return armyChess.chooseAction(engine.viewFor(state, player), player, 'master', {
    random: createRandom(9),
    isPastDeadline,
    recent: [],
  });
}

function playOn(state: ArmyState, turns: number, seed: number): ArmyState {
  const random = createRandom(seed);
  for (let turn = 0; turn < turns && !state.end; turn++) {
    const view = engine.viewFor(state, state.turn);
    const options = { random, isPastDeadline: never, recent: [] };
    const action = armyChess.chooseAction(view, state.turn, 'normal', options);
    state = engine.apply(state, state.turn, action);
  }
  return state;
}

/** Exchange pieces of the others that nobody has learned anything about */
function dealAgain(state: ArmyState, viewer: number, seed: number): ArmyState {
  const random = createRandom(seed);
  const met = new Set(state.clashes.flatMap(([attacker, defender]) => [attacker, defender]));
  const armies = state.armies.map((army, side) => {
    if (side === viewer) return army;
    let pieces = [...army];
    for (let i = 0; i < 200; i++) {
      const [a, b] = [random(), random()].map(part => Math.floor(part * ARMY_SIZE));
      const isUnknown = [a, b].every(slot => {
        const piece = side * ARMY_SIZE + slot;
        return !met.has(piece) && state.board.includes(piece);
      });
      // A flag nobody has seen may change places too, but not a commander's that has fallen
      if (!isUnknown || !army.includes('1')) continue;
      const other = [...pieces];
      [other[a], other[b]] = [other[b], other[a]];
      const hasMoved = (slot: number) => {
        const piece = side * ARMY_SIZE + slot;
        return state.board.indexOf(piece) !== startedGame(1, state.out.length).board.indexOf(piece);
      };
      const canBe = [a, b].every(slot => !hasMoved(slot) || !'MF'.includes(other[slot]));
      if (canBe && isLayoutLegal(other.join(''))) pieces = other;
    }
    return pieces.join('');
  });
  return { ...state, armies };
}

describe.each([3, 2])('With %i', sides => {
  it('should do the same whatever the others hide', () => {
    let changed = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const state = playOn(startedGame(seed, sides), seed * 9, seed);
      if (state.end) continue;
      const other = dealAgain(state, state.turn, seed + 50);
      state.armies.forEach((army, side) =>
        [...army].forEach((kind, slot) => (changed += kind === other.armies[side][slot] ? 0 : 1))
      );
      expect(choose(other)).toEqual(choose(state));
    }
    expect(changed).toBeGreaterThan(50);
  });

  it('should choose one of the setups, and not by what the others chose', () => {
    let state = engine.start(sides, createRandom(3));
    const action = choose(state, 0);
    expect(engine.legalActions(state, 0)).toContainEqual(action);
    state = engine.apply(state, 1, engine.legalActions(state, 1)[2]);
    expect(choose(state, 0)).toEqual(action);
  });

  it('should always play on, with chances that add up', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const state = playOn(startedGame(seed, sides), seed * 16, seed);
      if (state.end) continue;
      expect(engine.legalActions(state, state.turn)).toContainEqual(choose(state));
      const known = readKnowledge(engine.viewFor(state, state.turn), state.turn);
      const chances = mindFor(sides).foresee(known);
      expect(chances).toHaveLength(sides + 1);
      expect(chances.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    }
  });

  it('should answer at once when there is no time left', () => {
    const state = startedGame(2, sides);
    expect(engine.legalActions(state, 0)).toContainEqual(choose(state, 0, () => true));
  });
});

describe('What the master makes of a clash', () => {
  const pieces = { '0:0,2': '2', '0:5,1': 'F', '0:3,0': '6', '1:5,1': 'F', '1:4,2': '7' };

  it('should take the last flag when it can be sure of it', () => {
    // The commander of side 1 has fallen, so everybody sees its flag
    const state = placed({ ...pieces, '1:5,2': '3', '0@57': '5' }, 0, 2);
    const action = choose(state);
    const target = state.board.indexOf(ARMY_SIZE + state.armies[1].indexOf('F'));
    expect(action).toMatchObject({ type: 'move', to: target });
  });

  it('should count everything a clash can come to', () => {
    const state = placed({ ...pieces, '1:0,2': '9', '0:1,3': '8' }, 0, 2);
    const known = readKnowledge(engine.viewFor(state, 0), 0);
    const from = state.board.findIndex(p => p !== NOBODY && p < ARMY_SIZE && known.own[p] === 1);
    const moves = engine.legalActions(state, 0) as Extract<ArmyAction, { type: 'move' }>[];
    const clash = moves.find(move => move.from === from && state.board[move.to] !== NOBODY)!;
    const worth = judgeMove(known, clash.from, clash.to);
    expect(worth).toBeGreaterThan(0);
    expect(worth).toBeLessThan(1);
    // The knowledge itself stays as it was
    expect(known.board).toEqual(state.board);
    expect(known.quiet).toBe(0);
  });

  it('should go for a clash rather than lose by the count', () => {
    const state = { ...placed({ ...pieces, '1:0,2': '9' }, 0, 2), quiet: 59, taken: [3, 4] };
    const action = choose(state) as Extract<ArmyAction, { type: 'move' }>;
    expect(state.board[action.to]).not.toBe(NOBODY);
  });
});
