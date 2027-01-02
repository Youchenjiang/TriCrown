/**
 * Parts of rule cards that are made once and always speak the language that is chosen now
 */

import type { Move } from '../components/MoveScene';
import type { RuleCard } from '../games/types';

type CardWords = Pick<RuleCard, 'line' | 'spoken'>;

/** A card for `RuleCards` */
export const ruleCard = (words: () => CardWords, Picture: RuleCard['Picture']): RuleCard => ({
  get line() {
    return words().line;
  },
  get spoken() {
    return words().spoken;
  },
  Picture,
});

type MoveWords = Pick<Move, 'name' | 'spoken'>;

/** How a piece goes, for `MoveScene`. Written with `...how` it would keep the first language. */
export const pieceMove = (words: () => MoveWords, how: Omit<Move, keyof MoveWords>): Move =>
  Object.defineProperties({ ...how } as Move, {
    name: { enumerable: true, get: () => words().name },
    spoken: { enumerable: true, get: () => words().spoken },
  });
