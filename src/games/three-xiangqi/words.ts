/**
 * What things are called on screen
 */

import { t } from '../../i18n';
import type { ActionNote, PlayerCard, SideColor } from '../types';
import {
  CANNON,
  EMPTY,
  XiangqiAction,
  XiangqiState,
  checkersOf,
  engine,
  kindOf,
  ownerOf,
} from './engine';

export const SIDE_COLORS: SideColor[] = ['red', 'black', 'green'];

/**
 * General, guard, elephant, horse, chariot, cannon, soldier: every side has its own characters,
 * and they stand on the pieces in every language
 */
const GLYPHS = ['帥仕相傌俥炮兵', '將士象馬車包卒', '王士象馬車砲卒'];

export const glyphOf = (cell: number): string => GLYPHS[ownerOf(cell)][kindOf(cell)];
/** In a sentence */
export const nameOf = (cell: number): string => t.pieces[glyphOf(cell)];
export const sideName = (side: number): string => t.sides.names[SIDE_COLORS[side]];

export function describePlayer(state: XiangqiState, player: number): PlayerCard {
  const left = state.board.filter(cell => cell !== EMPTY && ownerOf(cell) === player).length;
  return { color: SIDE_COLORS[player], text: state.out[player] ? t.play.out : t.play.left(left) };
}

/** Sides in check, the one to move included */
export function sidesInCheck(state: XiangqiState): number[] {
  return state.out.flatMap((isOut, side) =>
    !isOut && checkersOf(state, side).length > 0 ? [side] : []
  );
}

export function describeAction(
  before: XiangqiState,
  player: number,
  action: XiangqiAction
): ActionNote {
  const taken = before.board[action.to];
  const sound = taken === EMPTY ? 'move' : 'capture';
  const after = engine.apply(before, player, action);
  if (after.fallen.length > 0) {
    const { side } = after.fallen[0];
    return { text: t.players.isOut(sideName(side)), sound };
  }
  const piece = nameOf(before.board[action.from]);
  const what = taken === EMPTY ? t.darkChess.moves(piece) : t.darkChess.takes(piece, nameOf(taken));
  const givesCheck = sidesInCheck(after).some(side => side !== player);
  return { text: givesCheck ? t.xiangqi.givesCheck(taken === EMPTY ? piece : what) : what, sound };
}

/** One line about the piece that was touched */
export function describeTouched(
  state: XiangqiState,
  player: number,
  index: number,
  reach: number[]
): string | null {
  const cell = state.board[index];
  const piece = nameOf(cell);
  const canTake = reach.some(to => state.board[to] !== EMPTY);
  if (ownerOf(cell) !== player) {
    const marks = canTake ? 'takes' : reach.length > 0 ? 'moves' : 'none';
    return t.xiangqi.rivalPiece(sideName(ownerOf(cell)), piece, marks);
  }
  if (reach.length === 0) {
    return checkersOf(state, player).length > 0
      ? t.xiangqi.stopCheckFirst
      : t.xiangqi.isStuck(piece);
  }
  return kindOf(cell) === CANNON ? t.darkChess.notes.cannon(piece) : null;
}

/** One line for the start of a turn, while nothing is touched */
export function describeTurn(state: XiangqiState, player: number): string | null {
  const joined = state.fallen.find(({ heir }) => heir === player);
  if (joined) return t.xiangqi.joined(sideName(joined.side));
  return checkersOf(state, player).length > 0 ? t.xiangqi.inCheck : null;
}
