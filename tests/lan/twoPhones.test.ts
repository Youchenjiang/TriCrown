/**
 * Two phones play over real connections: whole games, lost connections, leaving, other versions
 */

import net from 'net';
import type { Action, Match } from '../../src/core/types';
import {
  Phone,
  checkNothingLeaked,
  freePort,
  hangUp,
  hasEnded,
  isAt,
  openRoom,
  seen,
  startGame,
  until,
} from './phones';

jest.setTimeout(60_000);
afterEach(hangUp);

describe('Two phones', () => {
  it('should play whole games, again and again, without giving away a hidden piece', async () => {
    // Classic games can go on for ever, for example with only two cannons left; these ones end
    const { host, guest, wire } = await startGame({ SEED: '1' });
    const firstPlayers: number[] = [];
    const games: Match[][] = [];
    for (let game = 1; game <= 3; game++) {
      firstPlayers.push(host.last!.game.match!.currentPlayerIndex);
      await host.tell({ do: 'playOn', isOn: true });
      await guest.tell({ do: 'playOn', isOn: true });
      await until(() => hasEnded(host) && hasEnded(guest));

      const [real, shown] = [await host.everything(), await guest.everything()];
      games.push(real);
      expect(shown).toHaveLength(real.length);
      expect(shown.map(seen)).toEqual(real.map(seen));
      await until(() => host.last!.pastGames === game && guest.last!.pastGames === game);

      await host.tell({ do: 'playOn', isOn: false });
      await guest.tell({ do: 'playOn', isOn: false });
      const [first, second] = game % 2 ? [host, guest] : [guest, host];
      await first.tell({ do: 'again' });
      await until(() => first.last!.online.wantsAgain);
      expect(hasEnded(second)).toBe(true);
      await second.tell({ do: 'again' });
      await until(() => !hasEnded(host) && !hasEnded(guest));
      expect(host.last!.online.wantsAgain || guest.last!.online.wantsAgain).toBe(false);
    }
    expect(firstPlayers[1]).toBe(1 - firstPlayers[0]);
    expect(firstPlayers[2]).toBe(firstPlayers[0]);
    games.push(await host.everything());
    checkNothingLeaked(wire.heard, games);
  });

  it('should go on where it was after lost connections, and wait meanwhile', async () => {
    const { host, guest, wire } = await startGame();
    await host.tell({ do: 'playOn', isOn: true });
    await guest.tell({ do: 'playOn', isOn: true });
    for (const turn of [4, 9, 15]) {
      await until(() => isAt(host, turn) && isAt(guest, turn));
      wire.isBlocked = true;
      wire.cut();
      await until(() => guest.last!.online.isCut && host.last!.online.seats[1] === 'away');
      wire.isBlocked = false;
      await until(() => !guest.last!.online.isCut && host.last!.online.seats[1] === 'here');
    }
    const goal = guest.turn + 60;
    await until(() => isAt(host, goal) && isAt(guest, goal));
    await host.tell({ do: 'playOn', isOn: false });
    await guest.tell({ do: 'playOn', isOn: false });
    await host.everything(); // Both have heard it now
    await guest.everything();
    await until(() => host.turn === guest.turn && !guest.last!.game.isAsking);
    expect((await guest.everything()).map(seen)).toEqual((await host.everything()).map(seen));
    checkNothingLeaked(wire.heard, [await host.everything()]);
  });

  it('should take one action a turn, and only from whoever has it', async () => {
    const { host, guest } = await startGame();
    const flip = (pieceIndex: number): { do: string; action: Action } => ({
      do: 'play',
      action: { type: 'flip', pieceIndex },
    });
    const [mover, waiting] = host.last!.game.match!.currentPlayerIndex
      ? [guest, host]
      : [host, guest];
    // Twice at once: the second finds the turn gone
    await mover.tell(flip(0));
    await mover.tell(flip(1));
    if (waiting === guest) await waiting.tell(flip(2));
    await until(() => host.turn >= 1 && guest.turn === host.turn && !guest.last!.game.isAsking);
    await new Promise(resolve => setTimeout(resolve, 200));
    const real = await host.everything();
    expect((await guest.everything()).map(seen)).toEqual(real.map(seen));
    real.slice(1).forEach((match, i) => {
      expect(match.lastAction!.playerIndex).toBe(real[i].currentPlayerIndex);
    });
  });

  it('should tell the other when one leaves, and let the computer go on', async () => {
    const { host, guest } = await startGame();
    await guest.tell({ do: 'leave' });
    await until(() => host.last!.online.seats[1] === 'open' && !guest.last!.game.isApart);
    expect(host.last!.online.isOver).toBe(false);
    await host.tell({ do: 'computer' });
    await until(() => host.last!.game.seats[1] === 'normal');
    await host.tell({ do: 'leave' });
    await until(() => !host.last!.game.isApart && host.last!.online.stage === 'lobby');

    const second = await startGame();
    await second.host.tell({ do: 'leave' });
    await until(() => second.guest.last!.online.isOver);
  });

  it('should say who is a master, and let phones in that know of none', async () => {
    const table = ['you', 'master', 'guest'];
    const { host, guest } = await startGame({}, 'dark-chess', table);
    expect([...host.seats].sort()).toEqual(['guest', 'master', 'you']);
    expect([...guest.seats].sort()).toEqual(['guest', 'master', 'you']);
    hangUp();

    const { host: newer, wirePort } = await openRoom({}, 'dark-chess', table);
    const older = new Phone({
      CONNECT_PORT: `${wirePort}`,
      EDIT: JSON.stringify([
        'src/store/onlineStore.ts',
        'const { masters } = message;',
        'const masters = undefined as unknown;',
      ]),
    });
    await older.tell({ do: 'join', typed: '1' });
    await until(() => newer.isPlaying && older.isPlaying);
    expect([...older.seats].sort()).toEqual(['guest', 'hard', 'you']);
  });

  it('should not let another version of the app in', async () => {
    const { host, wirePort } = await openRoom();
    const guest = new Phone({
      CONNECT_PORT: `${wirePort}`,
      EDIT: JSON.stringify(['src/net/room.ts', 'ROOM_VERSION = 3', 'ROOM_VERSION = 4']),
    });
    await guest.tell({ do: 'join', typed: '1' });
    await until(() => guest.last?.online.problem === 'version');
    expect(host.last!.online.stage).toBe('waiting');
  });

  it('should not play a game with a phone that has other rules for it, either way', async () => {
    const OLD_RULES = {
      EDIT: JSON.stringify(['three-luzhanqi/index.ts', '3: 2, 2: 3', '3: 1, 2: 1']),
    };
    const NOW = {};
    for (const [hostRules, guestRules] of [
      [NOW, OLD_RULES],
      [OLD_RULES, NOW],
    ]) {
      const table = ['you', 'guest', 'easy'];
      const { host, wirePort } = await openRoom(hostRules, 'three-luzhanqi', table);
      const guest = new Phone({ CONNECT_PORT: `${wirePort}`, ...guestRules });
      await guest.tell({ do: 'join', typed: '1' });
      await until(() => guest.last?.online.problem === 'version');
      if (hostRules === OLD_RULES) continue;
      await until(() => host.last!.online.metOtherVersion);
      await new Promise(resolve => setTimeout(resolve, 700));
      expect(host.last!.online.stage).toBe('waiting');
    }
  });

  it('should keep a phone without the board for two out of that game only', async () => {
    // As in 1.5.0, where the same rules hold for three
    const BEFORE = JSON.stringify(['three-luzhanqi/index.ts', '3: 2, 2: 3', '3: 2, 2: 2']);
    for (const [table, isIn] of [
      [['you', 'guest', 'easy'], true],
      [['you', 'guest'], false],
    ] as [string[], boolean][]) {
      const { host, wirePort } = await openRoom({}, 'three-luzhanqi', table);
      const guest = new Phone({ CONNECT_PORT: `${wirePort}`, EDIT: BEFORE });
      await guest.tell({ do: 'join', typed: '1' });
      if (isIn) {
        await until(() => guest.last?.online.stage === 'playing');
        continue;
      }
      await until(() => guest.last?.online.problem === 'version');
      await until(() => host.last!.online.metOtherVersion);
      expect(host.last!.online.stage).toBe('waiting');
    }
  });

  it('should find each other when another app has the usual port', async () => {
    const other = net.createServer(socket => socket.destroy());
    await new Promise<void>(resolve => other.listen(0, '0.0.0.0', resolve));
    const { port } = other.address() as net.AddressInfo;
    const ports = {
      LISTEN_PORT: `${port}`,
      CONNECT_PORT: `${port}`,
      SPARE_PORT: `${await freePort()}`,
    };
    const host = new Phone(ports);
    await host.tell({ do: 'open', gameId: 'dark-chess', table: ['you', 'guest'] });
    await until(() => host.last?.online.stage === 'waiting');
    const guest = new Phone(ports);
    await guest.tell({ do: 'join', typed: '1' });
    await until(() => host.isPlaying && guest.isPlaying);
    other.close();
  });

  it('should say so when there is no such room', async () => {
    const guest = new Phone({ CONNECT_PORT: `${await freePort()}` });
    await guest.tell({ do: 'join', typed: '1' });
    await until(() => guest.last?.online.problem === 'not-found');
    await guest.tell({ do: 'join', typed: '300' });
    await until(() => guest.last?.online.problem === 'not-found');
  });
});
