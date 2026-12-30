import { chooseAction } from '../../../src/games/three-checkers/computer';
import { State, countSteps, engine } from '../../../src/games/three-checkers/engine';
import { SIZES, getStar } from '../../../src/games/three-checkers/star';
import type { AnyLevel } from '../../../src/games/types';
import { createRandom } from '../checkGame';

/** Time that is over after so many looks at the clock, however fast this computer is */
const brief = (looks: number) => {
  let left = looks;
  return () => left-- <= 0;
};

const think = (state: State, player: number, level: AnyLevel, looks: number, random = () => 0.5) =>
  chooseAction(state, player, level, { random, isPastDeadline: brief(looks), recent: [] });

/** A whole game of a master against others of one level, and whether the master won */
function playGame(other: AnyLevel, count: number, seed: number, size: string, looks: number) {
  const random = createRandom(seed);
  const seat = seed % count;
  let state = engine.start(count, random, size);
  while (!engine.result(state)) {
    const { turn } = state;
    const isOwn = turn === seat;
    const move = think(state, turn, isOwn ? 'master' : other, isOwn ? looks : 1e9, random);
    state = engine.apply(state, turn, move);
  }
  return { ...engine.result(state)!, isWon: engine.result(state)!.winner === seat };
}

describe('The master of 跳棋', () => {
  it.each(SIZES)('should beat the hard one on the %s board, also with little time', size => {
    const games = [1, 2, 3, 4].map(seed => playGame('hard', 2, seed, size, 40));
    games.forEach(({ reason }) => expect(reason).toBe('全部到家'));
    expect(games.filter(({ isWon }) => isWon).length).toBeGreaterThanOrEqual(3);
  });

  it('should win more often than two others together', () => {
    const games = Array.from({ length: 9 }, (_, i) => playGame('normal', 3, i + 1, 'small', 40));
    expect(games.filter(({ isWon }) => isWon).length).toBeGreaterThanOrEqual(6);
  });

  it.each([2, 3])('should do something allowed even without time, with %i players', count => {
    SIZES.forEach(size => {
      let state = engine.start(count, () => 0, size);
      const before = countSteps(state, 0);
      for (let i = 0; i < count * 12; i++) {
        const move = think(state, state.turn, 'master', 0);
        expect(engine.legalActions(state, state.turn)).toContainEqual(move);
        state = engine.apply(state, state.turn, move);
      }
      expect(countSteps(state, 0)).toBeLessThan(before);
    });
  });

  it('should play a game saved before there was a choice of boards', () => {
    const state = engine.start(3, () => 0, 'standard');
    delete state.size;
    const copy = JSON.stringify(state);
    const move = think(state, 0, 'master', 5);
    expect(engine.legalActions(state, 0)).toContainEqual(move);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it.each([2, 3])('should take the move that wins, with %i players', count => {
    const { holes, sides } = getStar('standard');
    const { goalHoles, homeHoles } = sides[count as 2 | 3][0];
    const front = goalHoles.find(hole => Math.abs(holes[hole].y) === 5)!;
    const outside = holes.find(
      h => h.corner === null && Math.abs(h.x - holes[front].x) <= 1 && h.y === holes[front].y + 1
    )!.index;
    const pieces: State['pieces'] = holes.map(() => null);
    goalHoles.forEach(hole => (pieces[hole] = 0));
    pieces[front] = null;
    pieces[outside] = 0;
    pieces[homeHoles[5]] = 1;
    const state: State = {
      playerCount: count as 2 | 3,
      size: 'standard',
      pieces,
      turn: 0,
      movesLeft: 90,
    };
    const move = think(state, 0, 'master', 20);
    expect(engine.result(engine.apply(state, 0, move))?.winner).toBe(0);
  });

  it('should see who is furthest once the moves run out', () => {
    const start = engine.start(2, () => 0, 'six');
    const last = { ...start, movesLeft: 1 };
    const move = think(last, 0, 'master', 20);
    expect(engine.result(engine.apply(last, 0, move))?.winner).toBe(0);
  });
});
