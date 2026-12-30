import { chooseAction } from '../../../src/games/three-reversi/computer';
import { playToTheEnd } from '../../../src/games/three-reversi/ending';
import {
  ReversiState,
  countStones,
  engine,
  getGrid,
} from '../../../src/games/three-reversi/engine';
import type { AnyLevel } from '../../../src/games/types';
import { createRandom } from '../checkGame';

const never = () => false;

/** Time that is over after so many looks at the clock, however fast this computer is */
const brief = (looks: number) => {
  let left = looks;
  return () => left-- <= 0;
};

function position(rows: string[], turn: number, playerCount: number): ReversiState {
  const size = playerCount === 2 ? 8 : 9;
  const text = rows
    .map(row => row.padEnd(size, '.'))
    .join('')
    .padEnd(size * size, '.');
  return { playerCount, stones: [...text].map(c => 'ABC'.indexOf(c)), turn, last: null };
}

/** Somewhere in a game of anybody's, with so many cells left and somebody to go */
function lateIn(playerCount: number, empties: number, random: () => number): ReversiState {
  for (;;) {
    let state = engine.start(playerCount, random);
    while (state.turn !== null) {
      if (state.stones.filter(stone => stone < 0).length === empties) return state;
      const actions = engine.legalActions(state, state.turn);
      state = engine.apply(state, state.turn, actions[Math.floor(random() * actions.length)]);
    }
  }
}

/** Stones ahead at the end when both do their best, worked out the slow way with the rules */
function bestLead(state: ReversiState, player: number): number {
  if (state.turn === null) {
    const counts = countStones(state);
    return counts[player] - counts[1 - player];
  }
  const { turn } = state;
  const leads = engine
    .legalActions(state, turn)
    .map(action => bestLead(engine.apply(state, turn, action), player));
  return turn === player ? Math.max(...leads) : Math.min(...leads);
}

/** Wins of a computer of one level against others of another, taking every seat in turn */
function playAgainst(
  level: AnyLevel,
  other: AnyLevel,
  playerCount: number,
  games: number,
  looks: number
) {
  const random = createRandom(7);
  let wins = 0;
  for (let game = 0; game < games; game++) {
    const seat = game % playerCount;
    let state = engine.start(playerCount, random);
    while (state.turn !== null) {
      const player = state.turn;
      const isOwn = player === seat;
      const isPastDeadline = isOwn ? brief(looks) : never;
      const action = chooseAction(state, player, isOwn ? level : other, { random, isPastDeadline });
      state = engine.apply(state, player, action);
    }
    if (engine.result(state)!.winner === seat) wins++;
  }
  return wins;
}

describe('The master of Reversi', () => {
  it('should see the end for two through to the last stone', () => {
    const random = createRandom(11);
    for (let i = 0; i < 12; i++) {
      const state = lateIn(2, 6, random);
      const player = state.turn!;
      const cells = engine.legalActions(state, player).map(({ cell }) => cell);
      const cell = playToTheEnd(getGrid(2), state.stones, player, cells, never)!;
      expect(bestLead(engine.apply(state, player, { cell }), player)).toBe(bestLead(state, player));
      expect(chooseAction(state, player, 'master', { random, isPastDeadline: never })).toEqual({
        cell: expect.any(Number),
      });
    }
  });

  it('should give up on the end when there is no time for it', () => {
    const state = lateIn(2, 10, createRandom(2));
    const player = state.turn!;
    const cells = engine.legalActions(state, player).map(({ cell }) => cell);
    expect(playToTheEnd(getGrid(2), state.stones, player, cells, () => true)).toBeNull();
    const broken = () => {
      throw new Error('broken clock');
    };
    expect(() => playToTheEnd(getGrid(2), state.stones, player, cells, broken)).toThrow('broken');
  });

  it('should take a corner when it can', () => {
    const state = position(['.BA', '', '', 'A.CB', '', '....BBBBC', '', 'A'], 0, 3);
    const options = { random: () => 0.5, isPastDeadline: brief(100) };
    expect(chooseAction(state, 0, 'master', options)).toEqual({ cell: 0 });
  });

  it.each([2, 3])('should do something allowed even without time, with %i players', count => {
    const random = createRandom(5);
    let state = engine.start(count, random);
    while (state.turn !== null) {
      const options = { random, isPastDeadline: () => true };
      const action = chooseAction(state, state.turn, 'master', options);
      state = engine.apply(state, state.turn, action);
    }
    expect(engine.result(state)).not.toBeNull();
  });

  it('should leave the position as it was, and come back from nothing', () => {
    const state = position(['', '', '...BB', '...BC'], 0, 3);
    const before = JSON.stringify(state);
    const action = chooseAction(state, 0, 'master', {
      random: Math.random,
      isPastDeadline: brief(9),
    });
    expect(engine.legalActions(state, 0)).toContainEqual(action);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('should beat the hard one, also with little time', () => {
    expect(playAgainst('master', 'hard', 2, 10, 150)).toBeGreaterThanOrEqual(7);
    // Against two of its own kind a third would be even
    expect(playAgainst('master', 'normal', 3, 18, 60)).toBeGreaterThanOrEqual(10);
  });
});
