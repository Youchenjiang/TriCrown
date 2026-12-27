/**
 * 軍棋 for two or three: hidden armies, railways between all sides, the last flag standing wins
 */

import { GameDefinition } from '../types';
import { Board } from './Board';
import { Emblem } from './Emblem';
import { PlayerDetail } from './PlayerDetail';
import { rules } from './ruleCards';
import { chooseAction } from './computer';
import { ArmyAction, ArmyState, engine } from './engine';
import { describeAction, describePlayer } from './notes';

const armyChess: GameDefinition<ArmyState, ArmyAction> = {
  id: 'three-luzhanqi',
  name: '軍棋',
  playerCounts: [3, 2],
  version: 1,
  // 2: headquarters of a side that is out let pieces go again; 3: the board for two is new
  rulesVersion: { 3: 2, 2: 3 },
  hasSecrets: true,
  engine,
  chooseAction,
  describePlayer,
  describeAction,
  Emblem,
  Board,
  rules,
  PlayerDetail,
};

export default armyChess;
