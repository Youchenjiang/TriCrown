import type { OpenGame } from '../openGame';
import { armyChess } from './armyChess';
import { checkers } from './checkers';
import { classic, threeKingdoms } from './darkChess';
import { reversi } from './reversi';
import { tanQi } from './tanQi';
import { xiangqi } from './xiangqi';

/** Every game that players from outside the app can join */
export const OPEN_GAMES: OpenGame[] = [
  threeKingdoms,
  classic,
  xiangqi,
  armyChess,
  checkers,
  reversi,
  tanQi,
];

/** Without a board it is on the usual one */
export function findOpenGame(id: string, board?: string): OpenGame | undefined {
  const game = OPEN_GAMES.find(known => known.id === id);
  return board === undefined ? game : game?.onBoard?.(board);
}
