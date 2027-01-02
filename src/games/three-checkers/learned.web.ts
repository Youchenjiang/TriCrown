/**
 * learned.ts for browsers, which fetch it on its own (../learning.ts)
 */

import { fetchLater } from '../learning';
import type { LearnedNet } from '../net';

export let LEARNED: Record<string, LearnedNet>;

fetchLater(
  'three-checkers',
  // With its ending, or it would mean this file
  // @ts-expect-error TypeScript only allows the ending with a setting the app does not need
  () => import('./learned.ts'),
  all => ({ LEARNED } = all)
);
