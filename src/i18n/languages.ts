/**
 * The languages people can choose from. One more is one more line here, with its words in a
 * folder of its own: docs/TRANSLATING.md.
 */

import type { Translation } from './types';

export interface Language {
  /** What it calls itself */
  name: string;
  words: Translation;
}

/** The app is written in this one, and falls back on it */
export const FIRST_LANGUAGE = 'zh-Hant';

/** By the tag that phones and browsers know it by */
export const LANGUAGES: Record<string, Language> = {
  // Its words are in zhHant, which the others are laid over
  [FIRST_LANGUAGE]: { name: '繁體中文', words: {} },
};
