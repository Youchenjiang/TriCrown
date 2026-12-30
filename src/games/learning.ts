/**
 * What the masters learned is large: together it is twice as long as the rest of the web version. A
 * phone has all of it in the app. A browser fetches it for one game at a time, when somebody comes
 * to that game (each `learned.web.ts` says how), so that the page itself opens as fast as before.
 */

const fetches = new Map<string, () => Promise<void>>();
const running = new Map<string, Promise<boolean>>();

/** Say that a game's part is not here yet, and how to get it */
export const fetchLater = (gameId: string, fetch: () => Promise<void>): void => {
  fetches.set(gameId, fetch);
};

/** Whether the master of this game can think */
export const hasLearned = (gameId: string): boolean => !fetches.has(gameId);

/** Get it if it is not here yet. False when that did not work; the next one who asks tries again. */
export function learn(gameId: string): Promise<boolean> {
  const fetch = fetches.get(gameId);
  if (!fetch) return Promise.resolve(true);
  const known = running.get(gameId);
  if (known) return known;
  const attempt = fetch()
    .then(() => fetches.delete(gameId))
    .catch(() => false)
    .finally(() => running.delete(gameId));
  running.set(gameId, attempt);
  return attempt;
}
