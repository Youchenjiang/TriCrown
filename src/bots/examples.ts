/**
 * Programs to start from. They play every game, and are shown to people as they stand in src/i18n.
 * Pure TypeScript - NO React dependencies
 */

import { Words, inEveryLanguage, t } from '../i18n';

export interface Example {
  id: string;
  name: string;
  code: string;
}

type ExampleId = keyof Words['programs']['examples'];
const example = (id: ExampleId): Example => ({
  id,
  get name() {
    return t.programs.examples[id].name;
  },
  get code() {
    return t.programs.examples[id].code;
  },
});

export const EXAMPLES: Example[] = (['random', 'greedy', 'ahead'] as const).map(example);

/** Which one this is, also when it was chosen while the app was in another language */
export const findExample = (code: string): Example | undefined =>
  EXAMPLES.find(({ id }) =>
    inEveryLanguage(({ programs }) => programs.examples[id as ExampleId].code).includes(code)
  );
