/**
 * Some games write why they ended into their positions, which are saved and sent to other phones.
 * Those texts are what older versions and phones in other languages know, so they never change;
 * what people read is looked up from them.
 */

import type { GameResult } from './types';

export function readEnd<K extends string>(
  end: GameResult | null,
  /** As they stand in the positions */
  stored: Record<K, string>,
  /** As people read them now */
  words: Record<K, string>
): GameResult | null {
  if (!end) return null;
  const known = (Object.keys(stored) as K[]).find(key => stored[key] === end.reason);
  // Whatever a newer version may have written is shown as it is
  return known === undefined ? end : { ...end, reason: words[known] };
}
