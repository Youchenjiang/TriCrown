/**
 * learned.ts for browsers, which fetch it on its own (../learning.ts)
 */

import { fetchLater } from '../learning';
import type { WrittenNet } from '../sight';

export let LEARNED_THREE: WrittenNet;
export let LEARNED_TWO: WrittenNet;

fetchLater(
  'three-luzhanqi',
  // With its ending, or it would mean this file
  // @ts-expect-error TypeScript only allows the ending with a setting the app does not need
  () => import('./learned.ts'),
  all => ({ LEARNED_THREE, LEARNED_TWO } = all)
);
