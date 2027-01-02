/**
 * The boards to choose from, the usual one first
 */

import React from 'react';
import { t } from '../../i18n';
import type { GameVariant } from '../types';
import { SizePicture } from './SizePicture';
import { SIZES, getStar } from './star';

export const variants: GameVariant[] = SIZES.map(board => ({
  id: board,
  get name() {
    return t.checkers.sizes[board];
  },
  get note() {
    return t.checkers.pieces(getStar(board).piecesPerPlayer);
  },
  Picture: ({ size }) => <SizePicture board={board} size={size} />,
}));
