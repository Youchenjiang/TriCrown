/**
 * Army chess, for players from outside the app
 * Pure TypeScript - NO React dependencies
 */

import { t } from '../../i18n';
import type { SideColor } from '../../games/types';
import { chooseAction } from '../../games/three-luzhanqi/computer';
import {
  ArmyAction,
  ArmyState,
  NOBODY,
  QUIET_LIMIT,
  engine,
  homeOf,
  kindOf,
  sideOf,
} from '../../games/three-luzhanqi/engine';
import {
  CENTRE,
  COLS,
  GROUND,
  ROWS,
  SLOT_SPOTS,
  isBase,
  isCamp,
  mapFor,
  placeOf,
} from '../../games/three-luzhanqi/map';
import {
  KINDS,
  KIND_COUNTS,
  UNKNOWN,
  isLayoutLegal,
  nameKind,
} from '../../games/three-luzhanqi/pieces';
import type { OpenMap, OpenPiece } from '../format';
import { OpenGame, nameColor } from '../openGame';

/** The same as on the board; that file draws, so it cannot be used here */
const SIDE_COLORS: SideColor[] = ['green', 'red', 'black'];
const COL_LETTERS = 'abcde';

/** Player, column and row, as that player sees them: 0a1 is player 0's front left */
const nameAt = (cell: number) => {
  const { side, row, col } = placeOf(cell);
  return cell >= CENTRE ? `m${side}` : `${side}${COL_LETTERS[col]}${row + 1}`;
};

/** Two sides face each other; three lie around a triangle in the middle */
function drawnAt(sides: number, cell: number): { x: number; y: number } {
  const { side, row, col } = placeOf(cell);
  const turn = (side * 2 * Math.PI) / sides;
  const across = col - (COLS - 1) / 2;
  const out = row + (sides === 2 ? 0.5 : 2.6);
  const [x, y] = [
    across * Math.cos(turn) - out * Math.sin(turn),
    across * Math.sin(turn) + out * Math.cos(turn),
  ];
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
}

function createMap(sides: number): OpenMap {
  const { nodes, roadSteps, railRuns } = mapFor(sides);
  return {
    cells: Array.from({ length: nodes }, (_, cell) => {
      const { side, row, col } = placeOf(cell);
      return {
        name: nameAt(cell),
        ...drawnAt(sides, cell),
        near: roadSteps[cell],
        // Railways: every way out, nearest cell first
        rails: railRuns[cell],
        side,
        row,
        col,
        isCamp: isCamp(cell),
        isBase: isBase(cell),
      };
    }),
    sides: Array.from({ length: sides }, (_, side) => ({
      // Where the 25 letters of a layout go, in this order
      layout: SLOT_SPOTS.map(spot => side * GROUND + spot),
    })),
  };
}
const MAPS = [2, 3].map(createMap);

const show = (view: ArmyState, piece: number): OpenPiece => ({
  owner: sideOf(piece),
  color: SIDE_COLORS[sideOf(piece)],
  kind: kindOf(view, piece),
  home: homeOf(piece),
});

const write = (view: ArmyState, piece: number) => {
  const kind = kindOf(view, piece);
  return nameColor(SIDE_COLORS[sideOf(piece)]) + (nameKind(kind) ?? '？');
};

const words = () => t.programs.armyChess;

export const armyChess: OpenGame<ArmyState, ArmyAction> = {
  id: 'three-luzhanqi',
  get name() {
    return t.games.armyChess;
  },
  playerCounts: [3, 2],
  stateVersion: 1,
  roomVersions: [2, 3],
  // What an attack leads to hangs on pieces nobody can see
  canLookAhead: false,
  mostSteps: 5000,
  start: engine.start,
  playersToAct: engine.playersToAct,
  legalActions: engine.legalActions,
  apply: engine.apply,
  result: engine.result,
  viewFor: engine.viewFor,
  chooseAction,

  map: players => MAPS[players - 2],

  read: view => ({
    cells: view.board.map(piece => (piece === NOBODY ? null : show(view, piece))),
    countdown: QUIET_LIMIT - view.quiet,
    attacks: view.clashes.map(([attacker, defender, left]) => ({
      attacker: homeOf(attacker),
      defender: homeOf(defender),
      left,
    })),
    sides: view.armies.map((_, side) => ({
      color: SIDE_COLORS[side],
      isOut: view.out[side],
      score: view.taken[side],
      pieces: view.board.filter(piece => piece !== NOBODY && sideOf(piece) === side).length,
    })),
  }),

  describeMove(view, _player, action) {
    if (action.type === 'setup')
      return { text: words().setup(action.layout), layout: action.layout };
    const { from, to } = action;
    const text = t.programs.goes(write(view, view.board[from]), nameAt(from), nameAt(to));
    const target = view.board[to];
    if (target === NOBODY) return { text, from, to };
    return {
      text: words().attacks(text, write(view, target)),
      from,
      to,
      takes: show(view, target),
    };
  },

  describeEvent(before, after, player, action) {
    // How somebody set up is nobody else's business
    if (action.type === 'setup') return { text: words().ready };
    const { met, fell } = after.last!;
    const event = {
      ...armyChess.describeMove(before, player, action),
      ...(fell.length > 0 && { out: fell }),
    };
    if (!met) return event;
    const left = words().left[met.outcome];
    return { ...event, text: event.text + t.marks.comma + left, left: met.outcome };
  },

  readAnswer: ({ layout }) =>
    typeof layout === 'string' && isLayoutLegal(layout) ? { type: 'setup', layout } : null,

  draw(view, player) {
    const mark = (cell: number) => {
      const piece = view.board[cell];
      if (piece !== NOBODY) {
        const kind = kindOf(view, piece);
        return nameColor(SIDE_COLORS[sideOf(piece)]) + (kind === UNKNOWN ? '?' : kind);
      }
      return isCamp(cell) ? '()' : isBase(cell) ? '[]' : ' .';
    };
    const pad = (text: string) => (/[^\x20-\x7e]/.test(text) ? text : `${text} `);
    const sides = view.armies.length;
    const grounds = Array.from({ length: sides }, (_, i) => (player + i) % sides).map(side => {
      const rows = Array.from({ length: ROWS }, (__, row) =>
        [
          `${row + 1} `,
          ...Array.from({ length: COLS }, (___, col) =>
            pad(mark(side * GROUND + row * COLS + col))
          ),
        ].join(' ')
      );
      const whose = side === player ? t.programs.you : t.programs.player(side);
      const state = view.out[side] ? t.programs.isOut : '';
      return [
        words().ground(whose, nameColor(SIDE_COLORS[side]), state, side),
        '   a   b   c   d   e',
        ...rows,
      ].join('\n');
    });
    if (sides === 2) return grounds.join('\n');
    const centre = Array.from({ length: sides }, (_, i) => `m${i}:${mark(CENTRE + i).trim()}`);
    return [...grounds, words().centre(centre.join('  '))].join('\n');
  },

  get fields() {
    return words().fields({ ground: GROUND, cols: COLS, centre: CENTRE });
  },

  rules(players) {
    const kinds = [...KINDS].map((letter, i) => ({
      letter,
      name: nameKind(letter),
      count: KIND_COUNTS[i],
    }));
    return words().rules(players, kinds, QUIET_LIMIT);
  },
};
