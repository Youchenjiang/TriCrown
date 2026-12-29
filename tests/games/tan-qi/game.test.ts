import game from '../../../src/games/tan-qi';
import { rulesVersionOf } from '../../../src/store/roomGames';
import { checkGame } from '../checkGame';

describe('彈棋', () => checkGame(game, { games: 20, mostTurns: 400 }));

it('should only be played with phones where the soldiers are as small, and keep older games', () => {
  expect(game.version).toBe(2);
  expect(rulesVersionOf(game, 2)).toBe(3);
  expect(rulesVersionOf(game, 3)).toBe(3);
});
