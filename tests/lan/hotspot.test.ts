/**
 * Away from any Wi-Fi: one phone shares its connection and the others go online through it. What
 * Android says of its connections is made up here; the rooms and the games are real.
 */

import { readRoomLink, toRoomLink } from '../../src/net/roomLink';
import { Phone, freePort, hangUp, hasEnded, letPlay, until } from './phones';

jest.setTimeout(60_000);
afterEach(hangUp);

const MOBILE_DATA = 'rmnet_data0 10.61.7.2 far\n';
/** The phone that shares its connection, whether or not it has mobile data or a Wi-Fi itself */
const SHARING = {
  'on Android 10 and earlier': {
    env: { WIFI: '0.0.0.0', CONNECTIONS: `${MOBILE_DATA}wlan0 192.168.43.1 shared\n` },
    address: '192.168.43.1',
  },
  'on Android 11 and later': {
    env: { WIFI: '0.0.0.0', CONNECTIONS: `${MOBILE_DATA}wlan1 192.168.187.203 shared\n` },
    address: '192.168.187.203',
  },
  'without mobile data': {
    env: { WIFI: '0.0.0.0', CONNECTIONS: 'ap0 10.42.9.18 shared\n' },
    address: '10.42.9.18',
  },
  'while on a Wi-Fi': {
    env: {
      WIFI: '192.168.1.7',
      CONNECTIONS: `${MOBILE_DATA}wlan0 192.168.1.7 joined\nwlan1 192.168.90.61 shared\n`,
    },
    address: '192.168.90.61',
  },
};
const lastPart = (address: string) => address.split('.')[3];

/** One opens a room at this address, the other types its number, and they play to the end */
async function playTogether(
  hostEnv: Record<string, string>,
  guestEnv: Record<string, string>,
  address: string
) {
  const port = `${await freePort()}`;
  const host = new Phone({ ...hostEnv, LISTEN_PORT: port, SEED: '1' });
  await host.tell({ do: 'open', gameId: 'dark-chess', table: ['you', 'guest'] });
  await until(() => host.last?.online.stage === 'waiting');
  expect(host.last!.online.addresses.map(own => own.address)).toContain(address);

  const guest = new Phone({ ...guestEnv, CONNECT_PORT: port, ROOM_AT: address, SEED: '1' });
  await guest.tell({ do: 'join', typed: lastPart(address) });
  await until(() => host.isPlaying && guest.isPlaying);
  await letPlay([host, guest], true);
  await until(() => hasEnded(host) && hasEnded(guest));
}

describe.each(Object.entries(SHARING))('A phone that shares its connection %s', (_, sharing) => {
  const network = sharing.address.slice(0, sharing.address.lastIndexOf('.'));
  const other = { WIFI: `${network}.144`, CONNECTIONS: `wlan0 ${network}.144 joined\n` };

  it('should open a room for a phone that uses it', () =>
    playTogether(sharing.env, other, sharing.address));

  it('should go into the room of a phone that uses it', () =>
    playTogether(other, sharing.env, other.WIFI));
});

describe('The QR code of a phone that is on a Wi-Fi and shares a hotspot', () => {
  const { env, address } = SHARING['while on a Wi-Fi'];
  const open = async (port: string) => {
    const host = new Phone({ ...env, LISTEN_PORT: port, SEED: '1' });
    await host.tell({ do: 'open', gameId: 'dark-chess', table: ['you', 'guest'] });
    await until(() => host.last?.online.stage === 'waiting');
    const link = toRoomLink(host.last!.online.addresses.map(own => own.address))!;
    return readRoomLink(link)!;
  };

  it.each([
    ['its Wi-Fi', '192.168.1.44', '192.168.1.7'],
    ['its hotspot', '192.168.90.144', address],
  ])('should bring in a phone on %s', async (_, own, roomAt) => {
    const port = `${await freePort()}`;
    const typed = await open(port);
    const guest = new Phone({
      WIFI: own,
      CONNECTIONS: `wlan0 ${own} joined\n`,
      CONNECT_PORT: port,
      ROOM_AT: roomAt,
    });
    await guest.tell({ do: 'join', typed });
    await until(() => guest.isPlaying);
  });

  it('should tell a phone with mobile data alone to connect first', async () => {
    const typed = await open(`${await freePort()}`);
    const guest = new Phone({ WIFI: '0.0.0.0', CONNECTIONS: MOBILE_DATA, ROOM_AT: 'nowhere' });
    await guest.tell({ do: 'join', typed });
    await until(() => guest.last?.online.problem === 'no-wifi');
  });
});

describe('A phone without a network', () => {
  it('should say so', async () => {
    const phone = new Phone({ WIFI: '0.0.0.0', CONNECTIONS: MOBILE_DATA });
    await phone.tell({ do: 'open', gameId: 'dark-chess', table: ['you', 'guest'] });
    await until(() => phone.last?.online.problem === 'no-wifi');
    await phone.tell({ do: 'join', typed: '144' });
    await until(() => phone.last?.online.problem === 'no-wifi');
  });
});
