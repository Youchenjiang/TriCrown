/**
 * A room on the Wi-Fi: one phone keeps it, the others come in and come back after a lost
 * connection. It knows seats, not games: what is played goes through as it is, for any number of
 * players.
 */

import { Network, Refused } from './network';
import { Message, Peer, RawSocket, TIMING, Timing } from './peer';

/**
 * Where rooms are found. The first one is the usual one, and all that 1.5 and earlier know. The
 * others are for a phone on which something else holds it.
 */
export const ROOM_PORTS = [28617, 28627, 28637, 28647];
/** The last room may only just be closing */
const PORT_TRIES = 3;
const PORT_WAIT_MS = 300;
/** Between attempts to go on listening where the system stopped it */
const REOPEN_MS = 1000;

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Raise it whenever phones with different versions could not play together */
// 2: classic games can end in a draw. 3: every game, for two or three phones
export const ROOM_VERSION = 3;
const APP = 'tricrown';

/** Connections that have not said who they are; more than this are turned away */
const MAX_STRANGERS = 8;

/** open: nobody yet. away: somebody lost the connection, and their place is kept. */
export type SeatState = 'open' | 'here' | 'away';

export interface HostedRoom {
  send: (seat: number, data: unknown) => void;
  /** Tell everyone it is over, and stop */
  close: () => void;
}

interface HostOptions {
  network: Network;
  /** Seat 0 belongs to this phone */
  seatCount: number;
  /** Told to everyone who comes in */
  about: unknown;
  onSeats: (seats: SeatState[]) => void;
  /** Somebody came in or came back, and knows nothing of what has happened so far */
  onArrive: (seat: number) => void;
  onMessage: (seat: number, data: unknown) => void;
  /** Somebody left on purpose; the seat is open again */
  onLeave: (seat: number) => void;
  /** Somebody could not come in, because their app is older or newer */
  onOtherVersion?: () => void;
  ports?: number[];
  timing?: Timing;
}

interface Seat {
  ticket: string;
  peer: Peer | null;
}

/** Hard enough to guess for anyone who only shares the Wi-Fi */
const newTicket = () =>
  Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('');

export async function hostRoom({
  network,
  seatCount,
  about,
  onSeats,
  onArrive,
  onMessage,
  onLeave,
  onOtherVersion = () => {},
  ports = ROOM_PORTS,
  timing = TIMING,
}: HostOptions): Promise<HostedRoom> {
  const guests: (Seat | null)[] = Array.from({ length: seatCount - 1 }, () => null);
  const strangers = new Set<Peer>();
  let isOpen = true;

  const states = (): SeatState[] => [
    'here',
    ...guests.map(guest => (!guest ? 'open' : guest.peer ? 'here' : 'away')),
  ];
  const tellSeats = () => {
    const seats = states();
    guests.forEach(guest => guest?.peer?.send({ t: 'seats', seats }));
    onSeats(seats);
  };

  const welcome = (peer: Peer, index: number, ticket: string) => {
    const seat = index + 1;
    const before = guests[index]?.peer;
    const guest: Seat = { ticket, peer };
    guests[index] = guest;
    if (before) {
      // The same phone, back before its old connection was missed
      before.onClose = () => {};
      before.close();
    }
    peer.trust();
    peer.onMessage = message => {
      if (message.t === 'data') onMessage(seat, message.data);
      if (message.t !== 'leave') return;
      guests[index] = null;
      peer.onClose = () => {};
      peer.close();
      tellSeats();
      onLeave(seat);
    };
    peer.onClose = () => {
      guest.peer = null;
      if (isOpen) tellSeats();
    };
    peer.send({ t: 'welcome', seat, ticket, about });
    tellSeats();
    onArrive(seat);
  };

  const receive = (peer: Peer, message: Message) => {
    strangers.delete(peer);
    if (message.t !== 'hello' || message.app !== APP) return peer.close();
    if (message.version !== ROOM_VERSION) {
      onOtherVersion();
      return peer.close({ t: 'refused', reason: 'version' });
    }

    const known = guests.findIndex(guest => guest !== null && guest.ticket === message.ticket);
    const free = known >= 0 ? known : guests.indexOf(null);
    if (free < 0) return peer.close({ t: 'refused', reason: 'full' });
    return welcome(peer, free, known >= 0 ? guests[known]!.ticket : newTicket());
  };

  const greet = (socket: RawSocket) => {
    if (!isOpen || strangers.size >= MAX_STRANGERS) {
      socket.on('error', () => {});
      socket.destroy();
      return;
    }
    const peer = new Peer(socket, timing);
    strangers.add(peer);
    const timer = setTimeout(() => peer.close(), timing.helloMs);
    peer.onClose = () => {
      clearTimeout(timer);
      strangers.delete(peer);
    };
    peer.onMessage = message => {
      clearTimeout(timer);
      receive(peer, message);
    };
  };

  let server: { close: () => void } | null = null;
  const listenOn = async (port: number) => {
    server = await network.listen(port, greet, () => reopen(port));
  };
  /** The guests come back to the port they know, so it has to be the same one */
  const reopen = async (port: number) => {
    while (isOpen) {
      await pause(REOPEN_MS);
      if (!isOpen) return;
      try {
        await listenOn(port);
        if (!isOpen) server?.close(); // Closed while it was on its way
        return;
      } catch {
        // Not yet
      }
    }
  };
  let failure: unknown;
  const attempts = [...Array(PORT_TRIES - 1).fill(ports[0]), ...ports];
  for (const [i, port] of attempts.entries()) {
    if (i > 0 && i < PORT_TRIES) await pause(PORT_WAIT_MS);
    try {
      await listenOn(port);
      break;
    } catch (error) {
      failure ??= error;
    }
  }
  if (!server) throw failure;
  onSeats(states());

  return {
    send: (seat, data) => guests[seat - 1]?.peer?.send({ t: 'data', data }),
    close: () => {
      if (!isOpen) return;
      isOpen = false;
      guests.forEach(guest => guest?.peer?.close({ t: 'closed' }));
      strangers.forEach(peer => peer.close());
      server?.close();
    },
  };
}

/** Why a guest is not in the room, or no longer */
export type RoomEnd = 'not-found' | 'version' | 'full' | 'closed';

export interface JoinedRoom {
  send: (data: unknown) => void;
  leave: () => void;
}

export interface Welcome {
  seat: number;
  /** Shown when coming back, to get the same seat */
  ticket: string;
  about: unknown;
}

interface GuestOptions {
  network: Network;
  address: string;
  /** From an earlier welcome to the same room */
  ticket?: string;
  onWelcome: (welcome: Welcome) => void;
  onSeats: (seats: SeatState[]) => void;
  onMessage: (data: unknown) => void;
  /** The connection was lost; it is being looked for again until `leave` */
  onLost: () => void;
  onEnd: (reason: RoomEnd) => void;
  ports?: number[];
  timing?: Timing;
}

const SEAT_STATES: unknown[] = ['open', 'here', 'away'];

export function joinRoom({
  network,
  address,
  ticket,
  onWelcome,
  onSeats,
  onMessage,
  onLost,
  onEnd,
  ports = ROOM_PORTS,
  timing = TIMING,
}: GuestOptions): JoinedRoom {
  let peer: Peer | null = null;
  let isIn = true;
  /** The port the room was found at. It never moves to another one. */
  let roomPort: number | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const end = (reason: RoomEnd) => {
    if (!isIn) return;
    isIn = false;
    clearTimeout(retry);
    peer?.close();
    onEnd(reason);
  };

  /** Look for the room, and again from time to time once it was found */
  const look = async () => {
    let turnedAway: RoomEnd | null = null;
    for (const port of roomPort === null ? ports : [roomPort]) {
      const answer = await knock(port);
      if (!isIn || answer === 'welcome') return;
      if (answer === 'no-phone') break;
      if (answer !== 'no-room') turnedAway ??= answer;
    }
    if (turnedAway) end(turnedAway);
    else if (roomPort === null) end('not-found');
    else retry = setTimeout(look, timing.retryMs);
  };

  /** What becomes of one attempt. Something else than a room may be there, and never answer. */
  const knock = async (port: number): Promise<RoomEnd | 'welcome' | 'no-room' | 'no-phone'> => {
    let socket;
    try {
      socket = await network.connect(address, port);
    } catch (error) {
      return error instanceof Refused ? 'no-room' : 'no-phone';
    }
    const current = new Peer(socket, timing);
    if (!isIn) {
      current.close();
      return 'no-room';
    }
    peer = current;
    return new Promise(resolve => {
      let isWelcome = false;
      const timer = setTimeout(() => current.close(), timing.helloMs);
      const turnAway = (reason: RoomEnd) => {
        resolve(reason);
        if (isWelcome) end(reason);
        else current.close();
      };

      current.onClose = () => {
        clearTimeout(timer);
        if (peer === current) peer = null;
        resolve('no-room');
        if (!isIn || !isWelcome) return;
        onLost();
        retry = setTimeout(look, timing.retryMs);
      };
      current.onMessage = message => {
        if (message.t === 'refused') {
          const isOutdated = message.reason === 'version';
          // Turned away on the way back: the seat is gone
          return turnAway(isOutdated ? 'version' : roomPort !== null ? 'closed' : 'full');
        }
        if (message.t === 'closed') return turnAway('closed');
        if (message.t === 'welcome') {
          if (typeof message.ticket !== 'string' || typeof message.seat !== 'number') return;
          clearTimeout(timer);
          isWelcome = true;
          roomPort = port;
          ticket = message.ticket;
          resolve('welcome');
          onWelcome({ seat: message.seat, ticket, about: message.about });
        }
        if (!isWelcome) return;
        if (message.t === 'data') onMessage(message.data);
        const { seats } = message;
        if (message.t === 'seats' && Array.isArray(seats)) {
          onSeats(seats.filter(seat => SEAT_STATES.includes(seat)));
        }
      };
      current.trust();
      current.send({ t: 'hello', app: APP, version: ROOM_VERSION, ticket });
    });
  };
  look();

  return {
    send: data => peer?.send({ t: 'data', data }),
    leave: () => {
      if (!isIn) return;
      isIn = false;
      clearTimeout(retry);
      peer?.close({ t: 'leave' });
    },
  };
}
