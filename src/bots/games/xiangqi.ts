/**
 * Chinese chess, for three and for two, for players from outside the app
 * Pure TypeScript - NO React dependencies
 */

import { t } from '../../i18n';
import { chooseAction } from '../../games/three-xiangqi/computer';
import {
  EMPTY,
  QUIET_LIMIT,
  XiangqiAction,
  XiangqiState,
  engine,
  homeOf,
  kindOf,
  ownerOf,
} from '../../games/three-xiangqi/engine';
import {
  FILES,
  ROWS,
  SIDE_POINTS,
  across,
  getGeometry,
  isPalace,
  toIndex,
  toPoint,
} from '../../games/three-xiangqi/geometry';
import { SIDE_COLORS, nameOf } from '../../games/three-xiangqi/words';
import type { OpenMap, OpenPiece } from '../format';
import { OpenGame, nameColor } from '../openGame';

const KIND_WORDS = ['General', 'Guard', 'Elephant', 'Horse', 'Chariot', 'Cannon', 'Soldier'];
const FILE_LETTERS = 'abcdefghi';

/** Side, file from that side's own left, and row from its back: 0e1 is where its general begins */
const nameAt = (point: number) => {
  const { side, row, file } = toPoint(point);
  return `${side}${FILE_LETTERS[file]}${row + 1}`;
};

/** Two sides face each other; three stand around a triangle of river */
function drawnAt(sides: number, point: number): { x: number; y: number } {
  const { side, row, file } = toPoint(point);
  const turn = (-side * 2 * Math.PI) / sides;
  const over = file - (FILES - 1) / 2;
  const out = ROWS - 1 - row + (sides === 2 ? 0.5 : 2.8);
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    x: round(over * Math.cos(turn) - out * Math.sin(turn)),
    y: round(over * Math.sin(turn) + out * Math.cos(turn)),
  };
}

function createMap(sides: number): OpenMap {
  const { rays } = getGeometry(sides);
  return {
    cells: Array.from({ length: sides * SIDE_POINTS }, (_, point) => {
      const { side, row, file } = toPoint(point);
      const near = [
        ...(row > 0 ? [toIndex(side, row - 1, file)] : []),
        ...(file > 0 ? [toIndex(side, row, file - 1)] : []),
        ...(file < FILES - 1 ? [toIndex(side, row, file + 1)] : []),
        ...(row < ROWS - 1 ? [toIndex(side, row + 1, file)] : across(sides, side, file)),
      ];
      return {
        name: nameAt(point),
        ...drawnAt(sides, point),
        near,
        lines: rays[point].map(({ points }) => points),
        side,
        row,
        file,
        isPalace: isPalace(point),
      };
    }),
  };
}
const MAPS = [2, 3].map(createMap);

const show = (cell: number): OpenPiece => ({
  owner: ownerOf(cell),
  color: SIDE_COLORS[ownerOf(cell)],
  kind: KIND_WORDS[kindOf(cell)],
  home: homeOf(cell),
});
const words = () => t.programs.xiangqi;
const write = (cell: number) => nameColor(SIDE_COLORS[ownerOf(cell)]) + nameOf(cell);

export const xiangqi: OpenGame<XiangqiState, XiangqiAction> = {
  id: 'three-xiangqi',
  get name() {
    return t.games.xiangqi;
  },
  playerCounts: [3, 2],
  stateVersion: 1,
  canLookAhead: true,
  mostSteps: 3000,
  start: engine.start,
  playersToAct: engine.playersToAct,
  legalActions: engine.legalActions,
  apply: engine.apply,
  result: engine.result,
  viewFor: engine.viewFor,
  chooseAction,

  map: players => MAPS[players - 2],

  read: view => ({
    cells: view.board.map(cell => (cell === EMPTY ? null : show(cell))),
    countdown: QUIET_LIMIT - view.quiet,
    sides: view.out.map((isOut, side) => {
      const pieces = view.board.filter(cell => cell !== EMPTY && ownerOf(cell) === side).length;
      return { color: SIDE_COLORS[side], isOut, score: pieces, pieces };
    }),
  }),

  describeMove({ board }, _player, { from, to }) {
    const text = t.programs.goes(write(board[from]), nameAt(from), nameAt(to));
    if (board[to] === EMPTY) return { text, from, to };
    return {
      text: t.programs.takes(text, write(board[to])),
      from,
      to,
      takes: show(board[to]),
    };
  },

  describeEvent(before, after, player, action) {
    const event = xiangqi.describeMove(before, player, action);
    if (after.fallen.length === 0) return event;
    const isOver = after.result !== null;
    const heirs = after.fallen.map(({ side, heir }) => words().inherits(side, heir));
    return {
      ...event,
      text: isOver ? event.text : event.text + t.marks.comma + heirs.join(t.marks.and),
      out: after.fallen.map(({ side }) => side),
    };
  },

  draw({ sides, board, out }, player) {
    const grounds = Array.from({ length: sides }, (_, i) => (player + i) % sides).map(side => {
      const rows = Array.from({ length: ROWS }, (__, i) => ROWS - 1 - i).map(row => {
        const cells = Array.from({ length: FILES }, (___, file) => {
          const cell = board[toIndex(side, row, file)];
          return cell === EMPTY ? '．．' : write(cell);
        });
        return `${row + 1} ${cells.join(' ')}`;
      });
      const whose = side === player ? t.programs.you : t.programs.player(side);
      const state = out[side] ? t.programs.isOut : '';
      return [
        words().ground(whose, nameColor(SIDE_COLORS[side]), state, side),
        '   ａ　 ｂ　 ｃ　 ｄ　 ｅ　 ｆ　 ｇ　 ｈ　 ｉ',
        ...rows,
      ].join('\n');
    });
    return grounds.join('\n');
  },

  get fields() {
    return words().fields(SIDE_POINTS, FILES);
  },

  rules: players => words().rules(players, QUIET_LIMIT),
};
