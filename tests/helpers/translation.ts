/**
 * What the tests for languages share: finding what a translation lacks, and a made-up language in
 * which every word can be told from one that was never translated
 */

import { zhHant } from '../../src/i18n/zhHant';
import type { Translation } from '../../src/i18n/types';

type Tree = { [key: string]: unknown };
const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const kindOf = (value: unknown) => (Array.isArray(value) ? 'list' : typeof value);

/** Chinese characters, and the marks that only stand between them */
export const CHINESE = /[\u2e80-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;

/** Every word that a translation lacks, has too many, or has as something else */
export function findGaps(words: Translation, first: unknown = zhHant, at = ''): string[] {
  const own = words as Tree;
  const all = first as Tree;
  const path = (key: string) => (at ? `${at}.${key}` : key);
  return [
    ...Object.keys(all).flatMap(key => {
      const [mine, theirs] = [own[key], all[key]];
      if (mine === undefined || mine === '') return [`${path(key)} is missing`];
      if (kindOf(mine) !== kindOf(theirs)) return [`${path(key)} is a ${kindOf(mine)}`];
      return isTree(theirs) ? findGaps(mine as Translation, theirs, path(key)) : [];
    }),
    ...Object.keys(own)
      .filter(key => !(key in all))
      .map(key => `${path(key)} is not known`),
  ];
}

/** Everything as Latin letters that say where it comes from, with the numbers and names in it */
function disguise(value: unknown, path: string): unknown {
  if (typeof value === 'string') return `<${path}>`;
  if (Array.isArray(value)) return value.map((item, i) => disguise(item, `${path}.${i}`));
  if (typeof value === 'function') {
    return (...given: unknown[]) => {
      const said = value(...given);
      return typeof said === 'string'
        ? `<${path} ${given.map(one => (isTree(one) ? '{}' : String(one))).join(' ')}>`
        : disguise(said, path);
    };
  }
  if (!isTree(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      const latin = CHINESE.test(key) ? `u${key.charCodeAt(0).toString(16)}` : key;
      return [key, disguise(item, path ? `${path}.${latin}` : latin)];
    })
  );
}
export const DISGUISED = disguise(zhHant, '') as Translation;
