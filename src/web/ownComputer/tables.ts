/**
 * What a program can be tried on: the games of the home screen, where dark chess for three and
 * for two are one, but are two games for whoever writes a program
 */

import type { OpenGame } from '../../bots/openGame';
import { findOpenGame } from '../../bots/games';
import { DARK_CHESS, GAMES } from '../../ui/games';

export interface OwnTable {
  /** Its id on the home screen */
  homeId: string;
  game: OpenGame;
  players: 2 | 3;
  /** For a game that has several */
  boards?: { id: string; name: string }[];
  board?: string;
}

/** Falls back to what there is, because the ids may come from an older version */
export function findTable(homeId: string, players: 2 | 3, board: string | null): OwnTable {
  const isKnown = homeId !== DARK_CHESS && GAMES.some(({ id }) => id === homeId);
  const game = isKnown ? findOpenGame(homeId) : undefined;
  if (!game) {
    const dark = players === 3 ? 'three-kingdoms' : 'classic';
    return { homeId: DARK_CHESS, game: findOpenGame(dark)!, players };
  }
  const { boards } = game;
  if (!boards) return { homeId, game, players };
  const chosen = boards.find(({ id }) => id === board) ?? boards[0];
  return { homeId, game: game.onBoard!(chosen.id)!, players, boards, board: chosen.id };
}
