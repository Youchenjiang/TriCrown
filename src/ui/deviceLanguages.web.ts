/// <reference lib="dom" />
/**
 * What the browser is set to, the language people like most first
 */

export const deviceLanguages = (): readonly string[] => navigator.languages ?? [navigator.language];
