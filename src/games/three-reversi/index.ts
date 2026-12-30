/** Reversi for three colours, or the usual two */

import { t } from '../../i18n';
import type { GameDefinition } from '../types';
import { Board } from './Board';
import { chooseAction } from './computer';
import { Emblem } from './Emblem';
import { ReversiAction, ReversiState, countStones, engine } from './engine';
import { rules } from './ruleCards';
import { SIDE_COLORS } from './sides';

const game: GameDefinition<ReversiState, ReversiAction> = {
  id: 'three-reversi',
  get name() {
    return t.games.reversi;
  },
  playerCounts: [3, 2],
  version: 1,
  hasSecrets: false,
  engine,
  hasMaster: true,
  chooseAction,
  describePlayer: (state, player) => ({
    color: SIDE_COLORS[player],
    text: t.reversi.stones(countStones(state)[player]),
  }),
  describeAction(before, player, action) {
    const count = engine.apply(before, player, action).last!.flipped.length;
    return count > 0
      ? { text: t.reversi.flips(count), sound: 'capture' }
      : { text: t.reversi.placed, sound: 'move' };
  },
  Emblem,
  Board,
  rules,
};

export default game;
