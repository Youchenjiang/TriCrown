/**
 * Runs inside the frame: starts the workers, and ends them
 */

import { ANSWER_LIMIT_MS, START_LIMIT_MS } from './limits';
import { Asker, Failure, createAsker } from './asking';
import { cleanCode, countLinesBefore, toOwnLine, toWorkerText } from './lines';
import type {
  FromFrame,
  FromReferee,
  SeriesRequest,
  SittingRequest,
  ToFrame,
  ToReferee,
} from './messages';

/** Put there by scripts/build-sandbox.js */
declare const __PROGRAM__: string;
declare const __REFEREE__: string;

/** After this many games lost to mistakes there is something to mend first */
const MOST_FOULS = 3;

const scope = globalThis as unknown as {
  origin: string;
  parent: { postMessage(message: FromFrame, origin: string): void };
  onmessage: (event: MessageEvent<ToFrame>) => void;
};
const tell = (message: FromFrame) => scope.parent.postMessage(message, '*');

interface Running {
  worker: Worker;
  end(): void;
}

function startWorker(text: string): Running {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
  const worker = new Worker(url);
  const end = () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
  return { worker, end };
}

/** A pasted program at one seat; the port is for whoever asks it */
function startProgram(
  text: string,
  onBroken: (failure: Failure) => void
): Running & { port: MessagePort } {
  const program = startWorker(text);
  program.worker.onerror = event => {
    event.preventDefault();
    const message = String(event.message ?? '程式讀不進來')
      .replace(/^Uncaught /, '')
      .slice(0, 300);
    onBroken({ message, line: toOwnLine(event.lineno, countLinesBefore(__PROGRAM__)) });
  };
  const { port1, port2 } = new MessageChannel();
  program.worker.postMessage(null, [port1]);
  return { ...program, port: port2 };
}

let stop: (() => void) | null = null;
let answer: ((message: Extract<ToFrame, { type: 'ask' }>) => void) | null = null;

function start(request: SeriesRequest): void {
  const text = toWorkerText(__PROGRAM__, cleanCode(request.code));
  // Habits need no worker of their own
  const programCount = request.habits
    ? 0
    : request.sitters.filter(sitter => sitter === 'own').length;
  const running = new Set<Running>();
  let next = 0;
  let finished = 0;
  let fouls = 0;
  let isOver = false;

  const end = () => {
    isOver = true;
    running.forEach(one => one.end());
    running.clear();
  };
  stop = end;
  const endOne = (one: Running) => {
    one.end();
    running.delete(one);
  };

  const openLane = () => {
    const referee = startWorker(__REFEREE__);
    running.add(referee);
    let programs: ReturnType<typeof startProgram>[] = [];

    const playNext = () => {
      if (next >= request.games) {
        endOne(referee);
        return;
      }
      // New workers each game: nothing is left over from the one before
      programs = Array.from({ length: programCount }, () =>
        startProgram(text, failure => {
          const broken: ToReferee = { type: 'broken', ...failure };
          referee.worker.postMessage(broken);
        })
      );
      programs.forEach(program => running.add(program));
      const ports = programs.map(({ port }) => port);
      const gameNumber = next++;
      const play: ToReferee = {
        type: 'play',
        request: { ...request, code: '' },
        gameNumber,
        ports,
      };
      referee.worker.postMessage(play, ports);
    };

    referee.worker.onmessage = ({ data }: MessageEvent<FromReferee>) => {
      if (isOver) return;
      tell(data);
      if (data.type !== 'game') return;
      programs.forEach(endOne);
      finished++;
      if (data.report.foul !== null) fouls++;
      if (finished === request.games || fouls >= MOST_FOULS) {
        end();
        tell({ type: 'done' });
      } else {
        playNext();
      }
    };
    playNext();
  };

  for (let lane = 0; lane < Math.min(request.lanes, request.games); lane++) openLane();
}

/** The page runs the game and only wants answers */
function sit({ code, seats, ...table }: SittingRequest): void {
  const text = toWorkerText(__PROGRAM__, cleanCode(code));
  const askers = new Map<number, { asker: Asker; begun: Promise<unknown>; number: number }>();
  const running = seats.map(seat => {
    const program = startProgram(text, failure => asker.breakOff(failure));
    const asker = createAsker(program.port);
    const begun = asker.ask({ type: 'begin', ...table }, START_LIMIT_MS);
    begun.catch(() => {}); // Told with the first turn
    askers.set(seat, { asker, begun, number: 0 });
    return program;
  });
  stop = () => running.forEach(program => program.end());

  tell({ type: 'seated' });
  answer = async ({ seat, turn, view }) => {
    const player = askers.get(seat)!;
    try {
      await player.begun;
      const number = ++player.number;
      const said = await player.asker.ask({ type: 'turn', number, turn, view }, ANSWER_LIMIT_MS);
      tell({ type: 'answer', seat, answer: said });
    } catch (error) {
      tell({ type: 'mistake', mistake: { ...(error as Failure), turn } });
    }
  };
}

// Opened in any other way than by host.ts it would have the origin of the app: run nothing then
if (scope.origin === 'null') {
  scope.onmessage = ({ data, source }) => {
    if (source !== (scope.parent as unknown)) return;
    if (data.type === 'ask') {
      answer?.(data);
      return;
    }
    stop?.();
    stop = null;
    answer = null;
    if (data.type === 'start') start(data.request);
    else if (data.type === 'sit') sit(data.request);
    else tell({ type: 'done' });
  };
  tell({ type: 'ready' });
}
