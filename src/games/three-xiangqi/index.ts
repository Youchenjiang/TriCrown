/**
 * Chinese chess for three sides, with the ordinary game for two
 */

import { t } from '../../i18n';
import type { GameDefinition } from '../types';
import { Board } from './Board';
import { Emblem } from './Emblem';
import { rules } from './ruleCards';
import { chooseAction } from './computer';
import { XiangqiAction, XiangqiState, engine } from './engine';
import { thinkAsMaster } from './master';
import { describeAction, describePlayer } from './words';

const game: GameDefinition<XiangqiState, XiangqiAction> = {
  id: 'three-xiangqi',
  get name() {
    return t.games.xiangqi;
  },
  playerCounts: [3, 2],
  version: 1,
  hasSecrets: false,
  engine,
  hasMaster: true,
  chooseAction: (view, player, level, options) =>
    level === 'master'
      ? thinkAsMaster(view, player, options).action
      : chooseAction(view, player, level, options),
  describePlayer,
  describeAction,
  Emblem,
  Board,
  rules,
};

export default game;
