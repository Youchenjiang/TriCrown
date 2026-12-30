/**
 * The few words of this game
 */

import { t } from '../../i18n';
import { ActionNote, PlayerCard } from '../types';
import { SIDE_COLORS } from './ArmyPiece';
import { ArmyAction, ArmyState, NOBODY, homeOf, kindOf, sideOf } from './engine';
import { isBase, isCamp } from './map';
import { BOMB, FLAG, KINDS, MINE, UNKNOWN, clash, nameKind } from './pieces';

export const countPieces = (state: ArmyState, side: number) =>
  state.board.filter(piece => piece !== NOBODY && sideOf(piece) === side).length;

export const describePlayer = (state: ArmyState, player: number): PlayerCard => ({
  color: SIDE_COLORS[player],
  text: state.out[player] ? t.play.out : t.play.left(countPieces(state, player)),
});

/** Never names a piece, because everybody reads this */
export function describeAction(before: ArmyState, _player: number, action: ArmyAction): ActionNote {
  if (action.type === 'setup') return { text: t.armyChess.ready, sound: 'flip' };
  const target = before.board[action.to];
  if (target === NOBODY) {
    const text = isCamp(action.to)
      ? t.armyChess.toCamp
      : isBase(action.to)
        ? t.armyChess.toBase
        : t.armyChess.moved;
    return { text, sound: 'move' };
  }
  const attacker = kindOf(before, before.board[action.from]);
  const defender = kindOf(before, target);
  if (defender === FLAG) return { text: t.armyChess.tookFlag, sound: 'capture' };
  // On another phone, before its holder says how it ended
  if (attacker === UNKNOWN || defender === UNKNOWN)
    return { text: t.armyChess.clashed, sound: 'capture' };
  return { text: t.armyChess.clashes[clash(attacker, defender)], sound: 'capture' };
}

/** What the viewer's own clashes tell about a piece of somebody else, in at most 15 characters */
export function describeRival(state: ArmyState, piece: number, viewer: number): string {
  const kind = kindOf(state, piece);
  if (kind !== UNKNOWN) return nameKind(kind);

  let beaten = KINDS.length;
  let wins = 0;
  let hasMoved = state.board[homeOf(piece)] !== piece;
  for (const [attacker, defender, outcome] of state.clashes) {
    if (attacker === piece) hasMoved = true;
    const loser = outcome === 'attacker' ? defender : outcome === 'defender' ? attacker : NOBODY;
    if ((attacker !== piece && defender !== piece) || loser === piece) continue;
    wins++;
    const lost = sideOf(loser) === viewer ? kindOf(state, loser) : MINE;
    if (lost !== MINE && lost !== BOMB) beaten = Math.min(beaten, KINDS.indexOf(lost));
  }
  const strongest = beaten < KINDS.length ? nameKind(KINDS[beaten]) : null;
  return t.armyChess.rival(hasMoved, strongest, wins);
}
