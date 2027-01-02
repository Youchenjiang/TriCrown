/**
 * Asks a pasted program for its answers over its channel, and does not wait for ever
 */

import { t } from '../../i18n';
import type { FromProgram, ToProgram } from './messages';

const LONGEST_MESSAGE = 300;

export interface Failure {
  message: string;
  line: number | null;
}

export interface Asker {
  /** What came back to this very message; rejects with a Failure */
  ask(message: ToProgram, limitMs: number): Promise<unknown>;
  /** The program did not even load: nothing more will come from it */
  breakOff(failure: Failure): void;
}

export function createAsker(port: MessagePort): Asker {
  let broken: Failure | null = null;
  let fail: ((failure: Failure) => void) | null = null;
  return {
    breakOff(failure) {
      broken = failure;
      fail?.(failure);
    },
    ask: (message, limitMs) =>
      new Promise((resolve, reject) => {
        const number = message.type === 'turn' ? message.number : 0;
        const settle = () => {
          clearTimeout(timer);
          port.onmessage = null;
          fail = null;
        };
        fail = failure => {
          settle();
          reject(failure);
        };
        const timer = setTimeout(
          () => fail?.({ message: t.programs.tooLong(limitMs / 1000), line: null }),
          limitMs
        );
        port.onmessage = ({ data }: MessageEvent<FromProgram>) => {
          // Whatever it sends, only a reply to what was asked counts
          if (data?.number !== number) return;
          if (data.type === 'error') {
            const text = String(data.message).slice(0, LONGEST_MESSAGE);
            fail?.({ message: text, line: typeof data.line === 'number' ? data.line : null });
          } else {
            settle();
            resolve(data.type === 'answer' ? data.answer : null);
          }
        };
        if (broken) fail(broken);
        else port.postMessage(message);
      }),
  };
}
