/**
 * Reversi, for three and for two, for players from outside the app
 * Pure TypeScript - NO React dependencies
 */

import { t } from '../../i18n';
import { chooseAction } from '../../games/three-reversi/computer';
import {
  EMPTY,
  ReversiAction,
  ReversiState,
  countStones,
  engine,
  getFlips,
  getGrid,
} from '../../games/three-reversi/engine';
import { SIDE_COLORS } from '../../games/three-reversi/sides';
import type { OpenPiece } from '../format';
import { OpenGame, drawGrid, gridMap, nameColor } from '../openGame';

const PIECES: OpenPiece[] = SIDE_COLORS.map((color, owner) => ({ owner, color, kind: 'Stone' }));
const MAPS = [2, 3].map(players => {
  const { size } = getGrid(players);
  return gridMap(size, size, true);
});
const mapFor = (players: number) => MAPS[players - 2];

export const reversi: OpenGame<ReversiState, ReversiAction> = {
  id: 'three-reversi',
  get name() {
    return t.games.reversi;
  },
  playerCounts: [3, 2],
  stateVersion: 1,
  canLookAhead: true,
  mostSteps: 200,
  start: engine.start,
  playersToAct: engine.playersToAct,
  legalActions: engine.legalActions,
  apply: engine.apply,
  result: engine.result,
  viewFor: engine.viewFor,
  chooseAction,

  map: mapFor,

  read: view => ({
    cells: view.stones.map(stone => (stone === EMPTY ? null : PIECES[stone])),
    countdown: null,
    sides: countStones(view).map((count, player) => ({
      color: SIDE_COLORS[player],
      isOut: false,
      score: count,
      pieces: count,
    })),
  }),

  describeMove({ playerCount, stones }, player, { cell }) {
    const turns = getFlips(getGrid(playerCount), stones, player, cell).length;
    return {
      text: t.programs.reversi.places(mapFor(playerCount).cells[cell].name, turns),
      place: cell,
      turns,
    };
  },
  describeEvent: (before, _after, player, action) => reversi.describeMove(before, player, action),

  draw: ({ playerCount, stones }) =>
    drawGrid(
      stones.map(stone => (stone === EMPTY ? '．' : nameColor(SIDE_COLORS[stone]))),
      getGrid(playerCount).size,
      1
    ),

  get fields() {
    return t.programs.reversi.fields;
  },

  rules: players => t.programs.reversi.rules(players),
};
