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

import type { FromFrame, SeriesRequest, ToFrame } from './messages';

/** Made by scripts/build-sandbox.js, next to the page of the app */
const PAGE = 'sandbox.html';

/** By then it has loaded, unless there is no connection */
const LOADING_LIMIT_MS = 15000;
const STOP_LIMIT_MS = 1000;

export interface Series {
  stop(): void;
}

type Heard = Exclude<FromFrame, { type: 'ready' }> | { type: 'unreachable' };

/** Starts a series; `onMessage` hears of every game, and of the end unless it was stopped */
export function startSeries(request: SeriesRequest, onMessage: (message: Heard) => void): Series {
  const element = document.createElement('iframe');
  // Without allow-same-origin the browser gives it an origin nobody else has
  element.setAttribute('sandbox', 'allow-scripts');
  element.setAttribute('aria-hidden', 'true');
  element.style.display = 'none';
  element.src = PAGE;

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
      const message: ToFrame = { type: 'start', request };
      element.contentWindow!.postMessage(message, '*');
      return;
    }
    onMessage(data);
  };
  window.addEventListener('message', hear);
  document.body.appendChild(element);
  return {
    stop() {
      isStopped = true;
      // The frame ends the workers and says so; taking it away would do too, only later
      const message: ToFrame = { type: 'stop' };
      element.contentWindow?.postMessage(message, '*');
      closing = setTimeout(close, STOP_LIMIT_MS);
    },
  };
}

/** One core stays free for the page itself */
export const countLanes = () => Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1));
