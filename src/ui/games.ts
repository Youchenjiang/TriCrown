/**
 * The games on the home screen, in the order they are listed
 */

import type { ComponentType } from 'react';
import { t } from '../i18n';
import { BOARD_GAMES, DARK_CHESS } from '../games';
import { DarkChessEmblem } from '../components/DarkChessEmblem';

export interface HomeGame {
  id: string;
  name: string;
  Emblem: ComponentType<{ size: number }>;
}

export { DARK_CHESS };

export const GAMES: HomeGame[] = [
  {
    id: DARK_CHESS,
    get name() {
      return t.games.darkChess;
    },
    Emblem: DarkChessEmblem,
  },
  ...BOARD_GAMES,
];
