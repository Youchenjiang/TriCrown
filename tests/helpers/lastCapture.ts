import { createInitialMatch } from '../../src/core/BoardGenerator';
import { GAME_MODES } from '../../src/core/GameModes';
import type { Match, Piece } from '../../src/core/types';

const piece = (type: Piece['type'], factionId: string): Piece => ({
  id: `last-${factionId}`,
  type,
  factionId,
  isRevealed: true,
  isDead: false,
});

/** A classic game that player 0 wins by taking what is on cell 1 with what is on cell 0 */
export function lastCapture(): Match {
  const match = createInitialMatch(GAME_MODES.classic);
  const board = match.board.map(() => null) as Match['board'];
  board[0] = piece('Rook', 'red');
  board[1] = piece('Pawn', 'black');
  const playerFactionMap = { 0: 'red', 1: 'black' };
  return { ...match, status: 'in-progress', playerFactionMap, board, turnCount: 10 };
}
