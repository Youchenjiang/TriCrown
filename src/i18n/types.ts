import type { zhHant } from './zhHant';

/** Every word of the app, in one language */
export type Words = typeof zhHant;

type Part<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => R
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]?: Part<T[K]> }
      : T;

/** The same in another language. Whatever is missing is shown in Traditional Chinese. */
export type Translation = Part<Words>;
