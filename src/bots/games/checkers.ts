/**
 * Chinese checkers, for three and for two, for players from outside the app
 * Pure TypeScript - NO React dependencies
 */

import { t } from '../../i18n';
import { chooseAction } from '../../games/three-checkers/computer';
import {
  Move,
  State,
  countInGoal,
  countSteps,
  engine,
  sideOf,
  starOf,
} from '../../games/three-checkers/engine';
import { SIDE_COLORS } from '../../games/three-checkers/sides';
import { PlayerCount, SIZES, Size, getStar } from '../../games/three-checkers/star';
import type { OpenMap } from '../format';
import { OpenGame, nameColor } from '../openGame';

/** Rows of the star from the top, each hole counted from the left: E5 */
const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTU';

const words = () => t.programs.checkers;
const boards = SIZES.map(id => ({
  id,
  get name() {
    return words().board(t.checkers.sizes[id], getStar(id).piecesPerPlayer);
  },
}));

function createCheckers(size: Size): OpenGame<State, Move> {
  const star = getStar(size);
  const { holes: HOLES, middle, piecesPerPlayer, movesPerPlayer, distance } = star;
  const top = middle * 2;
  const rows = [...ROW_LETTERS]
    .map((_, row) => HOLES.filter(({ y }) => y + top === row))
    .filter(({ length }) => length > 0);
  const cells: OpenMap['cells'] = rows.flatMap((holes, row) =>
    holes.map((hole, i) => ({
      name: `${ROW_LETTERS[row]}${i + 1}`,
      x: hole.x + hole.y / 2 + middle * 1.5,
      y: row,
      near: star.neighbours[hole.index].filter((n): n is number => n !== null),
      // Steps between two holes: the largest difference of the three numbers
      cube: [hole.x, hole.y, hole.z],
    }))
  );
  const nameOf = (cell: number) => cells[cell].name;
  const createMap = (players: PlayerCount): OpenMap => ({
    cells,
    sides: star.sides[players].map(({ homeHoles, goalHoles, goalTip }) => ({
      home: [...homeHoles],
      goal: [...goalHoles],
      goalTip,
    })),
  });
  const maps = { 2: createMap(2), 3: createMap(3) };

  const describeMove = (view: State, player: number, { from, to }: Move) => {
    const { goalTip } = sideOf(view, player);
    const nearer = distance(from, goalTip) - distance(to, goalTip);
    return { text: words().goes(nameOf(from), nameOf(to), nearer), from, to, nearer };
  };

  return {
    id: 'three-checkers',
    get name() {
      return t.games.checkers;
    },
    playerCounts: [3, 2],
    stateVersion: 1,
    boards,
    boardOf: state => starOf(state).size,
    onBoard: id => GAMES[id as Size],

    canLookAhead: true,
    mostSteps: 1000,
    start: (players, random) => engine.start(players, random, size),
    playersToAct: engine.playersToAct,
    legalActions: engine.legalActions,
    apply: engine.apply,
    result: engine.result,
    viewFor: engine.viewFor,
    chooseAction,

    map: players => maps[players as PlayerCount],

    read(view) {
      const colors = SIDE_COLORS[view.playerCount];
      return {
        cells: view.pieces.map(owner =>
          owner === null ? null : { owner, color: colors[owner], kind: 'Marble' }
        ),
        countdown: view.movesLeft,
        sides: colors.map((color, player) => ({
          color,
          isOut: false,
          // Pieces home come first, then the steps all pieces still have to go
          score: countInGoal(view, player) * 1000 - countSteps(view, player),
          pieces: piecesPerPlayer,
        })),
      };
    },

    describeMove,
    describeEvent: (before, _after, player, action) => describeMove(before, player, action),

    draw(view, player) {
      const colors = SIDE_COLORS[view.playerCount];
      const { goalHoles } = sideOf(view, player);
      const letters = rows.map((holes, row) => {
        const marks = holes.map(({ index }) => {
          const owner = view.pieces[index];
          if (owner !== null) return nameColor(colors[owner]);
          return goalHoles.includes(index) ? '◎' : '．';
        });
        const indent = ' '.repeat(Math.round(cells[holes[0].index].x * 2));
        return `${ROW_LETTERS[row]} ${indent}${marks.join('')}`;
      });
      return [...letters, words().legend].join('\n');
    },

    get fields() {
      return words().fields(HOLES.length);
    },

    rules: players =>
      words().rules(
        { pieces: piecesPerPlayer, moves: movesPerPlayer },
        // Where somebody else starts in a goal, they might never leave it
        players === 2 || size === 'small'
      ),
  };
}

const GAMES = Object.fromEntries(SIZES.map(size => [size, createCheckers(size)])) as Record<
  Size,
  OpenGame<State, Move>
>;

/** On the usual board */
export const checkers = GAMES[SIZES[0]];
