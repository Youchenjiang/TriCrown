import { Chances, readChances, sampleArmies } from '../../../src/games/three-luzhanqi/beliefs';
import { chooseAction } from '../../../src/games/three-luzhanqi/computer';
import { ArmyState, NOBODY, engine } from '../../../src/games/three-luzhanqi/engine';
import { ARMY_SIZE, nodeAt } from '../../../src/games/three-luzhanqi/map';
import { KINDS, isLayoutLegal } from '../../../src/games/three-luzhanqi/pieces';
import { Level } from '../../../src/games/types';
import { createRandom } from '../checkGame';
import { placed, startedGame } from './helpers';

const LEVELS: Level[] = ['easy', 'normal', 'hard'];
const never = () => false;

function choose(state: ArmyState, player: number, level: Level, recent: ArmyState[] = []) {
  return chooseAction(engine.viewFor(state, player), player, level, {
    random: createRandom(9),
    isPastDeadline: never,
    recent,
  });
}

/** Play on with normal computers */
function playOn(state: ArmyState, turns: number, random: () => number): ArmyState {
  for (let turn = 0; turn < turns && !state.end; turn++) {
    const player = state.turn;
    const action = chooseAction(engine.viewFor(state, player), player, 'normal', {
      random,
      isPastDeadline: never,
      recent: [],
    });
    state = engine.apply(state, player, action);
  }
  return state;
}

const chance = (chances: Chances, piece: number, kind: string) =>
  chances[piece][KINDS.indexOf(kind)];

describe('What a computer can tell', () => {
  it('should never rule out what is true, whatever has happened', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = playOn(startedGame(seed), 40 + seed * 8, createRandom(seed));
      if (state.end) continue;
      const chances = readChances(engine.viewFor(state, 0));
      for (let piece = 0; piece < 3 * ARMY_SIZE; piece++) {
        if (state.out[Math.floor(piece / ARMY_SIZE)]) continue;
        const kind = state.armies[Math.floor(piece / ARMY_SIZE)][piece % ARMY_SIZE];
        expect(chance(chances, piece, kind)).toBeGreaterThan(0);
        expect(chances[piece].reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      }
    }
  });

  it('should know its own army and the rules for setting up', () => {
    const state = startedGame(2);
    const chances = readChances(engine.viewFor(state, 0));
    [...state.armies[0]].forEach((kind, slot) => expect(chance(chances, slot, kind)).toBe(1));
    expect(chance(chances, ARMY_SIZE, 'F')).toBe(0);
    expect(chance(chances, ARMY_SIZE, 'M')).toBe(0);
    expect(chance(chances, ARMY_SIZE, 'B')).toBe(0);
    expect(chance(chances, ARMY_SIZE + 21, 'F')).toBeCloseTo(0.5, 1);
  });

  it('should learn from a clash, unless it does not remember', () => {
    const start = startedGame(2);
    // A piece of side 1 has beaten a regiment (5) of side 0
    const lost = start.armies[0].indexOf('5');
    const winner = ARMY_SIZE + 2;
    const board = start.board.map(piece => (piece === lost ? NOBODY : piece));
    const state: ArmyState = { ...start, board, clashes: [[winner, lost, 'attacker']] };
    const view = engine.viewFor(state, 0);
    const learned = readChances(view);
    for (const kind of '56789BM') expect(chance(learned, winner, kind)).toBe(0);
    expect(chance(learned, winner, '4')).toBeGreaterThan(0.2);
    expect(chance(readChances(view, false), winner, '9')).toBeGreaterThan(0);
  });

  it('should imagine complete armies', () => {
    const view = engine.viewFor(startedGame(2), 0);
    const random = createRandom(4);
    for (let i = 0; i < 30; i++) {
      const armies = sampleArmies(readChances(view), random);
      armies.forEach(army => expect(isLayoutLegal(army)).toBe(true));
    }
  });
});

describe('Computer players', () => {
  it.each(LEVELS)('%s should take a flag it can reach', level => {
    // The commander of side 1 is gone, so its flag is known
    const state = placed({
      '0:5,1': 'F',
      '0:3,2': '8',
      [`0@${nodeAt(1, 4, 1)}`]: '7',
      '1:5,1': 'F',
      '1:3,2': '8',
      '2:5,1': 'F',
      '2:3,2': '8',
    });
    expect(choose(state, 0, level)).toEqual({
      type: 'move',
      from: nodeAt(1, 4, 1),
      to: nodeAt(1, 5, 1),
    });
  });

  it('should use a piece that a fallen side no longer holds, and count with one', () => {
    // Side 1 is out: the piece in its headquarters is next to nothing but the way back
    const freed = nodeAt(1, 5, 1);
    const state = placed({ '0:5,1': 'F', [`0@${freed}`]: '3', '2:5,1': 'F', '2:3,2': '8' });
    state.out[1] = true;
    LEVELS.forEach(level => {
      let now = state;
      for (let turn = 0; turn < 4; turn++) {
        const action = choose(now, 0, level);
        expect(action.type).toBe('move');
        const next = engine.apply(now, 0, action);
        now = { ...next, turn: 0 };
      }
      expect(now.board[freed]).toBe(NOBODY);
    });
  });

  it('should defend its flag at normal and hard', () => {
    const state = placed({
      '0:5,1': 'F',
      '0:4,3': '2',
      '0:3,2': '8',
      [`1@${nodeAt(0, 4, 1)}`]: '6',
      '1:5,1': 'F',
      '1:3,2': '8',
      '2:5,1': 'F',
      '2:3,2': '8',
    });
    for (const level of ['normal', 'hard'] as Level[]) {
      expect(choose(state, 0, level)).toMatchObject({ to: nodeAt(0, 4, 1) });
    }
  });

  it('should pick one of the setups offered', () => {
    const state = engine.start(3, createRandom(5));
    LEVELS.forEach(level =>
      expect(engine.legalActions(state, 1)).toContainEqual(choose(state, 1, level))
    );
  });

  it('should answer at once when there is no time', () => {
    const state = startedGame(6);
    LEVELS.forEach(level => {
      const action = chooseAction(engine.viewFor(state, 0), 0, level, {
        random: createRandom(1),
        isPastDeadline: () => true,
        recent: [],
      });
      expect(engine.legalActions(state, 0)).toContainEqual(action);
    });
  });

  it('should stop trying moves out when time runs out in the middle', () => {
    const state = startedGame(6);
    for (const checks of [70, 75, 90]) {
      let asked = 0;
      const action = chooseAction(engine.viewFor(state, 0), 0, 'hard', {
        random: createRandom(1),
        isPastDeadline: () => ++asked > checks,
        recent: [],
      });
      expect(engine.legalActions(state, 0)).toContainEqual(action);
    }
  });

  it('should not go back and forth', () => {
    const state = placed({
      '0:5,1': 'F',
      '0:3,2': '8',
      '1:5,1': 'F',
      '1:3,2': '8',
      '2:5,1': 'F',
      '2:3,2': '8',
    });
    const first = choose(state, 0, 'hard');
    if (first.type !== 'move') throw new Error('Expected a move');
    const been = { ...state, board: [...state.board] };
    been.board[first.to] = state.board[first.from];
    been.board[first.from] = NOBODY;
    expect(choose(state, 0, 'hard', [been, been, been, been])).not.toEqual(first);
  });

  it('should play against a single rival: take its flag, guard its own, and never sit still', () => {
    const near = { '0:5,1': 'F', '0:3,2': '8', '1:5,1': 'F', '1:3,2': '8' };
    const taking = placed({ ...near, [`0@${nodeAt(1, 4, 1)}`]: '7' }, 0, 2);
    const guarding = placed({ ...near, '0:4,3': '2', [`1@${nodeAt(0, 4, 1)}`]: '6' }, 0, 2);
    LEVELS.forEach(level => {
      // Only two places can hold the flag, and this one has a piece that never moved
      expect(choose(taking, 0, level)).toMatchObject({ to: nodeAt(1, 5, 1) });
      const state = engine.start(2, createRandom(5));
      expect(engine.legalActions(state, 1)).toContainEqual(choose(state, 1, level));
    });
    for (const level of ['normal', 'hard'] as Level[]) {
      expect(choose(guarding, 0, level)).toMatchObject({ to: nodeAt(0, 4, 1) });
    }
  });

  it('should win more often against a single rival the higher its level', () => {
    const playTwo = (levels: Level[], games: number) => {
      let wins = 0;
      for (let game = 0; game < games; game++) {
        const random = createRandom(300 + game);
        let state = startedGame(300 + game, 2);
        while (!state.end) {
          const player = state.turn;
          const level = levels[(player + game) % 2];
          const view = engine.viewFor(state, player);
          const options = { random, isPastDeadline: never, recent: [] };
          state = engine.apply(state, player, chooseAction(view, player, level, options));
        }
        if (state.end.winner !== null && (state.end.winner + game) % 2 === 0) wins++;
      }
      return wins / games;
    };
    expect(playTwo(['normal', 'easy'], 80)).toBeGreaterThan(0.6);
  });

  it('should win more often the higher its level', () => {
    const play = (levels: Level[], games: number) => {
      const wins = [0, 0, 0];
      for (let game = 0; game < games; game++) {
        const random = createRandom(100 + game);
        let state = startedGame(100 + game);
        while (!state.end) {
          const player = state.turn;
          state = engine.apply(
            state,
            player,
            chooseAction(engine.viewFor(state, player), player, levels[(player + game) % 3], {
              random,
              isPastDeadline: never,
              recent: [],
            })
          );
        }
        if (state.end.winner !== null) wins[(state.end.winner + game) % 3]++;
      }
      return wins;
    };
    const [normal, ...easy] = play(['normal', 'easy', 'easy'], 60);
    expect(normal).toBeGreaterThan(Math.max(...easy));
  });
});
