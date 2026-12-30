/**
 * The words of the app in the language that is chosen
 * Pure TypeScript - NO React dependencies: the rules and the sandbox use it too
 *
 * Read `t.home.join` where the word is needed, and never keep it in a constant of a file: that is
 * filled only once, and would stay in the language the app began in.
 */

import { FIRST_LANGUAGE, LANGUAGES } from './languages';
import type { Translation, Words } from './types';
import { zhHant } from './zhHant';

export { FIRST_LANGUAGE, LANGUAGES } from './languages';
export type { Translation, Words } from './types';

type Tree = { [key: string]: unknown };
const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The words of a language, with the ones it does not have from the first */
function layOver(first: Tree, other: Tree): Tree {
  const both: Tree = { ...first };
  Object.entries(other).forEach(([key, value]) => {
    const under = first[key];
    if (value !== undefined)
      both[key] = isTree(under) && isTree(value) ? layOver(under, value) : value;
  });
  return both;
}
const complete = (words: Translation): Words => layOver(zhHant, words) as Words;

let language = FIRST_LANGUAGE;
let words: Words = zhHant;

export const getLanguage = (): string => language;

/** Whoever shows something has to draw it anew afterwards: src/store/language.ts sees to that */
export function setLanguage(tag: string): void {
  if (tag === language) return;
  language = Object.keys(LANGUAGES).includes(tag) ? tag : FIRST_LANGUAGE;
  words = complete(LANGUAGES[language].words);
}

/** The words in every language, for finding out what an older text was */
export const inEveryLanguage = <T>(read: (words: Words) => T): T[] =>
  Object.values(LANGUAGES).map(({ words: own }) => read(complete(own)));

/** Always in the language that is chosen now */
export const t = Object.defineProperties(
  {},
  Object.fromEntries(
    Object.keys(zhHant).map(part => [
      part,
      { enumerable: true, get: () => words[part as keyof Words] },
    ])
  )
) as Words;

/** Chinese is written in two ways, and a region says which */
const SCRIPTS: Record<string, string> = {
  tw: 'hant',
  hk: 'hant',
  mo: 'hant',
  cn: 'hans',
  sg: 'hans',
};

/** Phones say zh_TW_#Hant, browsers zh-TW; anything after u- is about numbers and calendars */
const partsOf = (tag: string): string[] =>
  tag
    .toLowerCase()
    .replace(/[_#]+/g, '-')
    .replace(/-u-.*$/, '')
    .split('-');

/** The language that suits somebody best who wants these, the one they like most first */
export function pickLanguage(wanted: readonly string[], known = Object.keys(LANGUAGES)): string {
  for (const tag of wanted) {
    const [base, ...more] = partsOf(tag);
    const same = known.filter(other => partsOf(other)[0] === base);
    if (same.length === 0) continue;
    const isAt = (part?: string) => (other: string) => !!part && partsOf(other).includes(part);
    const script = more.find(({ length }) => length === 4) ?? SCRIPTS[more[more.length - 1]];
    // The same way of writing counts for more than the region; any is better than none
    const inScript = same.filter(isAt(script));
    const likely = inScript.length > 0 ? inScript : same;
    return (
      likely.find(other => more.some(part => part !== script && isAt(part)(other))) ?? likely[0]
    );
  }
  return FIRST_LANGUAGE;
}
