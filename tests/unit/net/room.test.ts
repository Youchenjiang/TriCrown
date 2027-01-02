/**
 * Rooms for any number of players and any game, over real connections
 */

import net from 'net';
import { Network, createNetwork, toErrorCode } from '../../../src/net/network';
import { HostedRoom, JoinedRoom, SeatState, hostRoom, joinRoom } from '../../../src/net/room';
import { toAddress, toAddresses, toRoomNumber } from '../../../src/net/roomNumber';

const network = createNetwork(net as never, async () => []);
const PORTS = [28700, 28701];
const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach(close => close()));

async function until(isTrue: () => unknown, ms = 4000) {
  const end = Date.now() + ms;
  while (!isTrue()) {
    if (Date.now() > end) throw new Error(`Waited in vain: ${isTrue}`);
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

/** Something else that has a port. It lets everybody in and never says a word, unless told to. */
async function occupy(port: number, onSocket: (socket: net.Socket) => void = () => {}) {
  const sockets: net.Socket[] = [];
  const server = net.createServer(socket => {
    sockets.push(socket.on('error', () => {}));
    onSocket(socket);
  });
  await new Promise<void>(resolve => server.listen(port, '0.0.0.0', resolve));
  const close = () => {
    sockets.forEach(socket => socket.destroy());
    server.close();
  };
  open.push(close);
  return close;
}

async function openRoom(seatCount: number) {
  const log = { seats: [] as SeatState[], arrived: [] as number[], left: [] as number[] };
  const heard: [number, unknown][] = [];
  const room: HostedRoom = await hostRoom({
    network,
    ports: PORTS,
    seatCount,
    about: { game: 'anything', seatCount },
    onSeats: seats => (log.seats = seats),
    onArrive: seat => log.arrived.push(seat),
    onMessage: (seat, data) => heard.push([seat, data]),
    onLeave: seat => log.left.push(seat),
  });
  open.push(room.close);
  return { room, log, heard };
}

async function comeIn() {
  const log = { seat: 0, about: null as unknown, seats: [] as SeatState[], end: '' };
  const heard: unknown[] = [];
  const room: JoinedRoom = joinRoom({
    network,
    ports: PORTS,
    address: '127.0.0.1',
    onWelcome: ({ seat, about }) => Object.assign(log, { seat, about }),
    onSeats: seats => (log.seats = seats),
    onMessage: data => heard.push(data),
    onLost: () => {},
    onEnd: reason => (log.end = reason),
  });
  open.push(room.leave);
  // Long enough to give up on something that never says a word
  await until(() => log.seat > 0 || log.end, 7000);
  return { room, log, heard };
}

describe('A room for three', () => {
  it('should seat everyone, and carry whatever is said to whom it is meant for', async () => {
    const host = await openRoom(3);
    expect(host.log.seats).toEqual(['here', 'open', 'open']);
    const [first, second] = [await comeIn(), await comeIn()];
    expect([first.log.seat, second.log.seat]).toEqual([1, 2]);
    expect(first.log.about).toEqual({ game: 'anything', seatCount: 3 });
    await until(() => first.log.seats.join() === 'here,here,here');

    const state = { 棋盤: ['將', null, { x: 1.5, 'a\nb': '「」😀' }], next: [0, 2] };
    host.room.send(2, state);
    second.room.send({ layout: state });
    await until(() => second.heard.length > 0 && host.heard.length > 0);
    expect(second.heard).toEqual([state]);
    expect(first.heard).toEqual([]);
    expect(host.heard).toEqual([[2, { layout: state }]]);

    expect((await comeIn()).log.end).toBe('full');
  });

  it('should give a seat to somebody else once it was left, and end for all together', async () => {
    const host = await openRoom(3);
    const [first, second] = [await comeIn(), await comeIn()];
    first.room.leave();
    await until(() => host.log.left.length > 0);
    expect(host.log.seats).toEqual(['here', 'open', 'here']);
    const third = await comeIn();
    expect(third.log.seat).toBe(1);
    expect(host.log.arrived).toEqual([1, 2, 1]);

    host.room.close();
    await until(() => second.log.end && third.log.end);
    expect([second.log.end, third.log.end]).toEqual(['closed', 'closed']);
  });

  it('should open at the next port when another app has the usual one, and be found there', async () => {
    await occupy(PORTS[0]);
    const host = await openRoom(3);
    const [first, second] = [await comeIn(), await comeIn()];
    expect([first.log.seat, second.log.seat]).toEqual([1, 2]);
    host.room.send(1, 'hello');
    await until(() => first.heard.length > 0);
    expect((await comeIn()).log.end).toBe('full');
  }, 30000);

  it('should wait for the last room to be gone rather than move', async () => {
    const vacate = await occupy(PORTS[0]);
    setTimeout(vacate, 400);
    const host = await openRoom(2);
    expect(host.room).toBeTruthy();
    const socket = net.createConnection({ host: '127.0.0.1', port: PORTS[0] });
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', resolve);
      socket.on('error', reject);
    });
    socket.destroy();
  });

  it('should say why it cannot be opened when every port is taken', async () => {
    await Promise.all(PORTS.map(port => occupy(port)));
    const error = await openRoom(2).catch(reason => reason);
    expect(toErrorCode(error)).toBe('EADDRINUSE');
  });

  it('should not be found where there is none', async () => {
    expect((await comeIn()).log.end).toBe('not-found');
  });

  it('should go on at the same port when the system stops it from listening', async () => {
    let lose = () => {};
    const ports: number[] = [];
    const shaky: Network = {
      ...network,
      listen: async (port, onSocket, onLost = () => {}) => {
        ports.push(port);
        const server = await network.listen(port, onSocket, onLost);
        lose = () => {
          server.close();
          onLost();
        };
        return server;
      },
    };
    const room = await hostRoom({
      network: shaky,
      ports: PORTS,
      seatCount: 2,
      about: {},
      onSeats: () => {},
      onArrive: () => {},
      onMessage: () => {},
      onLeave: () => {},
    });
    open.push(room.close);
    lose();
    await until(() => ports.length === 2);
    expect(ports).toEqual([PORTS[0], PORTS[0]]);
    expect((await comeIn()).log.seat).toBe(1);
  });
});

describe('What the system says is wrong', () => {
  it('should be told by its code, or else in short', () => {
    expect(toErrorCode(Object.assign(new Error('x'), { code: 'EACCES' }))).toBe('EACCES');
    expect(toErrorCode('bind failed: EADDRINUSE (Address already in use)')).toBe('EADDRINUSE');
    expect(toErrorCode('Address already in use')).toBe('Address already in use');
    expect(toErrorCode('a'.repeat(200))).toHaveLength(60);
    expect(toErrorCode(undefined)).toBe('');
  });
});

describe('Room numbers', () => {
  it('should be the last part of the address, or all of it', () => {
    expect(toRoomNumber('192.168.1.23')).toBe('23');
    expect(toAddress('23', '192.168.1.7')).toBe('192.168.1.23');
    expect(toAddress(' 10.0.0.5 ', null)).toBe('10.0.0.5');
  });

  it('should be nothing when it cannot be an address', () => {
    ['', '256', '-1', '1.2.3', '1.2.3.4.5', 'abc', '1.2.3.x'].forEach(typed =>
      expect(toAddress(typed, '192.168.1.7')).toBeNull()
    );
    expect(toAddress('23', null)).toBeNull();
  });

  it('should be looked for on every network of a phone that is on two', () => {
    const own = ['192.168.1.7', '192.168.43.1'];
    expect(toAddresses('23', own)).toEqual(['192.168.1.23', '192.168.43.23']);
    expect(toAddresses('10.0.0.5', own)).toEqual(['10.0.0.5']);
    expect(toAddresses('10.0.0.5', [])).toEqual(['10.0.0.5']);
    expect(toAddresses('23', [])).toEqual([]);
    expect(toAddresses('256', own)).toEqual([]);
  });
});
