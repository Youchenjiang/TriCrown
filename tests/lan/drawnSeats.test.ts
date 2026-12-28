/**
 * Who sits on which side of whom changes by chance from game to game, for everybody alike
 */

import { Phone, hangUp, hasEnded, letPlay, startGame, startWithThree, until } from './phones';

jest.setTimeout(60_000);
afterEach(hangUp);

/** The phones in the order of play, starting from the one that opened the room */
const around = ({ last }: Phone) => {
  const { phones } = last!.online;
  const own = phones.indexOf(0);
  return phones.map((_, i) => phones[(own + i) % phones.length]).join();
};

it.each(['tan-qi', 'dark-chess'])('should draw both ways of sitting in %s', async gameId => {
  const seen = new Set<string>();
  for (let seed = 1; seen.size < 2 && seed < 12; seed++) {
    const { everybody } = await startWithThree(gameId, { SEED: `${seed * 7919}` });
    expect(new Set(everybody.map(around)).size).toBe(1);
    seen.add(around(everybody[0]));
    hangUp();
  }
  expect([...seen].sort()).toEqual(['0,1,2', '0,2,1']);
});

it('should leave a friend beside the phone they share, game after game', async () => {
  const { host, guest } = await startGame({}, 'tan-qi', ['you', 'friend', 'guest']);
  const both = [host, guest];
  for (let game = 0; game < 5; game++) {
    const { seats } = host;
    expect(seats[(seats.indexOf('you') + 1) % 3]).toBe('friend');
    await letPlay(both, true);
    await until(() => both.every(hasEnded), 30_000);
    await letPlay(both, false);
    await host.tell({ do: 'again' });
    await guest.tell({ do: 'again' });
    await until(() => both.every(phone => !hasEnded(phone) && phone.turn === 0));
  }
});
