/// <reference lib="dom" />
/**
 * What a web page calls to let a pasted program play
 *
 * The program must not get at the page, at what the app has saved, or at the network. Three
 * things see to that, each by itself enough for its part:
 * - the frame is sandboxed without an origin of its own, so nothing saved can be reached and the
 *   page around it cannot be touched;
 * - the page in it allows no connection at all, and workers started there inherit that;
 * - the program runs in a worker, which has no page, and which the frame ends when time is up.
 */

import type { OpenTurn } from '../format';
import type { FromFrame, Mistake, SeriesRequest, SittingRequest, ToFrame } from './messages';

/** Made by scripts/build-sandbox.js, next to the page of the app */
const PAGE = 'sandbox.html';

/** By then it has loaded, unless there is no connection */
const LOADING_LIMIT_MS = 15000;
const STOP_LIMIT_MS = 1000;

type Heard = Exclude<FromFrame, { type: 'ready' }> | { type: 'unreachable' };

interface Sandbox {
  send(message: ToFrame): void;
  stop(): void;
}

/** Opens the page and begins with this; `onMessage` hears everything until it was stopped */
function openSandbox(first: ToFrame, onMessage: (message: Heard) => void): Sandbox {
  const element = document.createElement('iframe');
  // Without allow-same-origin the browser gives it an origin nobody else has
  element.setAttribute('sandbox', 'allow-scripts');
  element.setAttribute('aria-hidden', 'true');
  element.style.display = 'none';
  element.src = PAGE;

  const send = (message: ToFrame) => element.contentWindow?.postMessage(message, '*');
  const close = () => {
    clearTimeout(closing);
    clearTimeout(loading);
    window.removeEventListener('message', hear);
    element.remove();
  };
  let closing: ReturnType<typeof setTimeout> | undefined;
  const loading = setTimeout(() => {
    close();
    if (!isStopped) onMessage({ type: 'unreachable' });
  }, LOADING_LIMIT_MS);
  let isStopped = false;
  const hear = (event: MessageEvent<FromFrame>) => {
    if (event.source !== element.contentWindow) return;
    const { data } = event;
    if (data.type === 'done') close();
    if (isStopped) return;
    if (data.type === 'ready') {
      clearTimeout(loading);
      send(first);
      return;
    }
    onMessage(data);
  };
  window.addEventListener('message', hear);
  document.body.appendChild(element);
  return {
    send,
    stop() {
      isStopped = true;
      // The frame ends the workers and says so; taking it away would do too, only later
      send({ type: 'stop' });
      closing = setTimeout(close, STOP_LIMIT_MS);
    },
  };
}

export type Series = Pick<Sandbox, 'stop'>;

/** Starts a series; `onMessage` hears of every game, and of the end unless it was stopped */
export const startSeries = (request: SeriesRequest, onMessage: (message: Heard) => void): Series =>
  openSandbox({ type: 'start', request }, onMessage);

export interface SittingPrograms {
  /** Resolves with whatever the program there said, which can be anything; never when it failed */
  ask(seat: number, turn: OpenTurn, view: unknown): Promise<unknown>;
  stop(): void;
}

/** Programs that play at some seats of a game the page itself runs */
export function seatPrograms(
  request: SittingRequest,
  /** The mistake and whose it was, or nothing when the sandbox did not open */
  onProblem: (mistake?: Mistake, seat?: number) => void
): SittingPrograms {
  const waiting = new Map<number, (answer: unknown) => void>();
  const unsent: ToFrame[] = [];
  let isOpen = false;
  const sandbox = openSandbox({ type: 'sit', request }, message => {
    if (message.type === 'seated') {
      isOpen = true;
      unsent.splice(0).forEach(sandbox.send);
    } else if (message.type === 'answer') {
      waiting.get(message.seat)?.(message.answer);
      waiting.delete(message.seat);
    } else if (message.type === 'mistake') onProblem(message.mistake, message.seat);
    else if (message.type === 'unreachable') onProblem();
  });
  return {
    ask: (seat, turn, view) =>
      new Promise(resolve => {
        waiting.set(seat, resolve);
        const message: ToFrame = { type: 'ask', seat, turn, view };
        if (isOpen) sandbox.send(message);
        else unsent.push(message);
      }),
    stop: sandbox.stop,
  };
}

/** One core stays free for the page itself */
export const countLanes = () => Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1));
