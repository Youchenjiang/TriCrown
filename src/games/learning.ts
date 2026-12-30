/**
 * What the masters learned is large: together it is twice as long as the rest of the web version. A
 * phone has all of it in the app. A browser fetches it for one game at a time, when somebody comes
 * to that game (each `learned.web.ts` says how), so that the page itself opens as fast as before.
 *
 * The sandbox (src/bots/sandbox) cannot fetch anything. The page hands it what it has fetched.
 */

interface Part {
  fetch: () => Promise<object>;
  put: (all: any) => void;
}

const missing = new Map<string, Part>();
const running = new Map<string, Promise<boolean>>();
/** Everything that came later, for whoever has to pass it on */
const arrived = new Map<string, object>();

/** Say that a game's part is not here yet, how to get it, and where it belongs */
export const fetchLater = (gameId: string, fetch: Part['fetch'], put: Part['put']): void => {
  missing.set(gameId, { fetch, put });
};

/** Whether the master of this game can think */
export const hasLearned = (gameId: string): boolean => !missing.has(gameId);

/** What was fetched for this game, to hand to a sandbox */
export const learnedFor = (gameId: string): object | undefined => arrived.get(gameId);

/** Take in the part of a game that somebody else fetched */
export function takeLearned(gameId: string, all: object): void {
  missing.get(gameId)?.put(all);
  missing.delete(gameId);
}

/** Get it if it is not here yet. False when that did not work; the next one who asks tries again. */
export function learn(gameId: string): Promise<boolean> {
  const part = missing.get(gameId);
  if (!part) return Promise.resolve(true);
  const known = running.get(gameId);
  if (known) return known;
  const attempt = part
    .fetch()
    .then(all => {
      arrived.set(gameId, { ...all });
      takeLearned(gameId, all);
      return true;
    })
    .catch(() => false)
    .finally(() => running.delete(gameId));
  running.set(gameId, attempt);
  return attempt;
}
