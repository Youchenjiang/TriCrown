/**
 * 跳棋 - Chinese checkers for three, or for two
 */

import { t } from '../../i18n';
import type { GameDefinition } from '../types';
import { Board } from './Board';
import { chooseAction } from './computer';
import { Emblem } from './Emblem';
import { Move, State, countInGoal, engine, findPathOf, sideOf, starOf } from './engine';
import { rules } from './ruleCards';
import { variants } from './variants';
import { SIDE_COLORS } from './sides';

const game: GameDefinition<State, Move> = {
  id: 'three-checkers',
  get name() {
    return t.games.checkers;
  },
  playerCounts: [3, 2],
  variants,
  variantOf: state => starOf(state).size,
  version: 1,
  hasSecrets: false,

  engine,
  hasMaster: true,
  chooseAction,

  describePlayer: (state, player) => ({
    color: SIDE_COLORS[state.playerCount][player],
    text: t.checkers.isHome(countInGoal(state, player)),
  }),
  describeAction: (before, player, action) => ({
    text: describeMove(before, player, action),
    sound: 'move',
  }),

  Emblem,
  Board,
  rules,
};
export default game;

function describeMove(before: State, player: number, { from, to }: Move): string {
  const { goalHoles } = sideOf(before, player);
  if (goalHoles.includes(to) && !goalHoles.includes(from)) return t.checkers.oneHome;
  if (starOf(before).distance(from, to) === 1) return t.checkers.step;
  const pieces = [...before.pieces];
  pieces[from] = null;
  pieces[to] = player;
  const jumps = findPathOf({ ...before, pieces }, { from, to }).length - 1;
  return jumps === 1 ? t.checkers.jump : t.checkers.jumps(jumps);
}
