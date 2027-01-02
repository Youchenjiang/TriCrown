/**
 * Opening and finding connections, on the phone or in Node: both offer the same functions
 */

import type { OwnAddress } from './ownAddresses';
import type { RawSocket } from './peer';

interface RawServer {
  on(event: string, listener: (...args: any[]) => void): unknown;
  listen(options: { port: number; host: string }, listener: () => void): unknown;
  close(): unknown;
}

export interface SocketLibrary {
  createServer(listener: (socket: any) => void): RawServer;
  createConnection(options: any, listener: () => void): RawSocket;
}

export interface Network {
  /**
   * Rejects when the port cannot be used. `onLost` is told when it can no longer be, later on.
   */
  listen(
    port: number,
    onSocket: (socket: RawSocket) => void,
    onLost?: () => void
  ): Promise<{ close: () => void }>;
  /** Rejects when nobody answers, with `Refused` when that phone is there without a room */
  connect(host: string, port: number): Promise<RawSocket>;
  /** Where others reach this phone: none when it is neither on a Wi-Fi nor shares a hotspot */
  ownAddresses(): Promise<OwnAddress[]>;
}

const CONNECT_MS = 3000;

/** The phone is there, but nothing listens on that port */
export class Refused extends Error {}

/** What the system says is wrong, as short as it can be told: EADDRINUSE, for example */
export function toErrorCode(error: unknown): string {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  if (typeof code === 'string') return code;
  // The package for the phone gives plain text: "bind failed: EADDRINUSE (Address already in use)"
  const text = String(message ?? error ?? '');
  return text.match(/\bE[A-Z]{3,}\b/)?.[0] ?? text.slice(0, 60);
}

export function createNetwork(
  library: SocketLibrary,
  ownAddresses: () => Promise<OwnAddress[]>,
  /** Extra options for each attempt to connect, tried in turn */
  attempts: object[] = [{}]
): Network {
  const connectOnce = (host: string, port: number, extra: object) =>
    new Promise<RawSocket>((resolve, reject) => {
      const socket = library.createConnection(
        { host, port, connectTimeout: CONNECT_MS, ...extra },
        () => {
          clearTimeout(timer);
          resolve(socket);
        }
      );
      const fail = (error?: unknown) => {
        clearTimeout(timer);
        socket.destroy();
        const isRefused = /ECONNREFUSED|refused/i.test(toErrorCode(error));
        reject(isRefused ? new Refused() : new Error('Nobody answers'));
      };
      const timer = setTimeout(fail, CONNECT_MS);
      socket.on('error', fail);
      socket.on('close', fail);
    });

  /** The attempt that got an answer last, which is the one to begin with */
  let best = 0;

  return {
    ownAddresses,
    listen: (port, onSocket, onLost = () => {}) =>
      new Promise((resolve, reject) => {
        const server = library.createServer(onSocket);
        let isOpen = false;
        const close = () => {
          if (isOpen) server.close();
          isOpen = false;
        };
        server.on('error', error => {
          if (!isOpen) return reject(error);
          close();
          return onLost();
        });
        server.listen({ port, host: '0.0.0.0' }, () => {
          isOpen = true;
          resolve({ close });
        });
      }),
    connect: async (host, port) => {
      let failure: unknown;
      for (const index of [best, ...attempts.keys()].filter((i, at) => at === 0 || i !== best)) {
        try {
          const socket = await connectOnce(host, port, attempts[index]);
          best = index;
          return socket;
        } catch (error) {
          if (!(failure instanceof Refused)) failure = error;
          if (error instanceof Refused) best = index;
        }
      }
      throw failure;
    },
  };
}
