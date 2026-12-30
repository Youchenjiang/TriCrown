/**
 * Whole games of the app's computers in the page that scripts/build-sandbox.js makes, with only
 * what that page holds and what the app hands it. The other tests run the same code from its files.
 */

import { OPEN_GAMES } from '../../src/bots/games';
import type {
  FromReferee,
  SeriesRequest,
  Sitter,
  ToReferee,
} from '../../src/bots/sandbox/messages';
import { ALL_LEVELS } from '../../src/store/seats';

const { build } = require('../../scripts/build-sandbox') as {
  build: () => { parts: Record<'program' | 'referee', string> };
};
const { parts } = build();

/** The game on the home screen, by whose name the app keeps what its master learned */
const homeOf = (gameId: string) =>
  ['three-kingdoms', 'classic'].includes(gameId) ? 'dark-chess' : gameId;
const LATER = ['dark-chess', 'three-luzhanqi', 'three-checkers', 'three-reversi'];
const learnedOf = (homeId: string): SeriesRequest['learned'] =>
  LATER.includes(homeId)
    ? // As it arrives from another window
      {
        gameId: homeId,
        all: JSON.parse(JSON.stringify(require(`../../src/games/${homeId}/learned`))),
      }
    : undefined;

/** One game in a worker that has nothing but the built text; ends early after enough moves */
function play(gameId: string, sitters: Sitter[], learned?: SeriesRequest['learned']) {
  let moves = 0;
  let isTold = false;
  const enough = new Error('enough');
  let now = 0;
  const scope = {
    onmessage: async (_: { data: ToReferee }) => {},
    postMessage(message: FromReferee) {
      if (message.type === 'moves') moves += message.moves.length;
      if (message.type === 'game') isTold = true;
      if (moves >= 30) throw enough;
    },
  };
  // A clock of its own: every look at it takes a while, so nobody thinks for long
  const clock = { now: () => (now += 5) };
  new Function('globalThis', 'Date', parts.referee)(scope, clock);
  const request = { language: 'zh-Hant', gameId, sitters, games: 1, lanes: 1, learned };
  return scope
    .onmessage({ data: { type: 'play', request, gameNumber: 0, ports: [] } })
    .catch(error => {
      if (error !== enough) throw error;
    })
    .then(() => isTold || moves >= 30);
}

const GAMES = OPEN_GAMES.flatMap(({ id, playerCounts }) =>
  playerCounts.map((players): [string, number] => [id, players])
);

describe.each(GAMES)('%s for %i', (gameId, players) => {
  it.each(ALL_LEVELS)('should be played by the %s computer', async level => {
    const learned = level === 'master' ? learnedOf(homeOf(gameId)) : undefined;
    expect(await play(gameId, Array(players).fill(level), learned)).toBe(true);
  });
});

it('should start the part for pasted programs', () => {
  expect(() => new Function('globalThis', parts.program)({})).not.toThrow();
});
