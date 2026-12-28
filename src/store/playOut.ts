/**
 * Playing a game to its end behind the next one: whoever was knocked out has begun again, and the
 * computers still settle who wins
 */

import { useScores } from './scoreStore';

/**
 * Longest a computer may think here. Without any time the hard one plays no better than the easy
 * one; with much more of it the game in front would stutter.
 */
const THINKING_MS = 25;

/**
 * One action at a time, so that the game in front goes on in between. `next` gives null once the
 * game is decided. A game that cannot go on is handed over as far as it came.
 */
export function playOut<Game>(
  game: Game,
  next: (game: Game, thinkingMs: number) => Game | null,
  onEnd: (game: Game) => void
): void {
  useScores.getState().expect(1);
  const goOn = (now: Game) =>
    setTimeout(() => {
      let after: Game | null = null;
      try {
        after = next(now, THINKING_MS);
      } catch (error) {
        console.warn('Could not play the game out', error);
      }
      if (after) {
        goOn(after);
        return;
      }
      onEnd(now);
      useScores.getState().expect(-1);
    }, 0);
  goOn(game);
}
