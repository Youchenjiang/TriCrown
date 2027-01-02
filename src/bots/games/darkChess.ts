/**
 * Dark chess, for three and for two, for players from outside the app
 * Pure TypeScript - NO React dependencies
 */

import { t } from '../../i18n';
import { createInitialMatch } from '../../core/BoardGenerator';
import { chooseComputerAction } from '../../core/ComputerPlayer';
import { executeAction, getLegalMoves } from '../../core/GameEngine';
import { GAME_MODES } from '../../core/GameModes';
import { getPieceGlyph } from '../../core/glyphs';
import { chooseMasterAction } from '../../games/dark-chess/master';
import type { Action, GameMode, Match, Piece } from '../../core/types';
import type { OpenPiece } from '../format';
import { nameColor, OpenGame, drawGrid, gridMap } from '../openGame';

/** A match without its mode, which holds functions and could not be sent anywhere */
export type DarkState = Omit<Match, 'mode'>;

function toState(match: Match): DarkState {
  const state: Partial<Match> = { ...match };
  delete state.mode;
  return state as DarkState;
}

type Kind = Pick<Piece, 'factionId' | 'type' | 'glyph'>;
const nameKind = ({ factionId, type, glyph }: Kind) => `${factionId} ${type} ${glyph}`;
const kindsByMode = new Map<string, Kind[]>();

/** Every piece a game begins with */
function listKinds(mode: GameMode): Kind[] {
  const known = kindsByMode.get(mode.id);
  if (known) return known;
  const kinds = createInitialMatch(mode).board.flatMap(piece =>
    piece ? [{ factionId: piece.factionId, type: piece.type, glyph: piece.glyph }] : []
  );
  kindsByMode.set(mode.id, kinds);
  return kinds;
}

/**
 * A match as another phone sends it, which leaves out what lies face down. Everybody can work
 * out what that must be: all there is, less what has been seen. Where it lies stays unknown, so
 * the order in which it is filled in means nothing.
 */
export function fromPublic(match: Match): DarkState {
  const seen = [
    ...match.board.filter((piece): piece is Piece => piece !== null && piece.isRevealed),
    ...Object.values(match.capturedByFaction).flat(),
  ].map(nameKind);
  const hidden = listKinds(match.mode).filter(kind => {
    const at = seen.indexOf(nameKind(kind));
    if (at >= 0) seen.splice(at, 1);
    return at < 0;
  });
  return toState({
    ...match,
    board: match.board.map(piece =>
      piece && !piece.isRevealed ? { ...piece, ...hidden.shift()! } : piece
    ),
  });
}

const words = () => t.programs.darkChess;
/** What a piece goes by in a sentence */
const nameOfPiece = (piece: Piece) => t.pieces[getPieceGlyph(piece)];

const HIDDEN: OpenPiece = { owner: null, color: null, kind: '?' };

export function createDarkChess(mode: GameMode, mostSteps: number): OpenGame<DarkState, Action> {
  const { cols, rows } = mode.gridDimensions;
  const isThree = mode.playerCount === 3;
  const toMatch = (state: DarkState): Match => ({ ...state, mode });
  const map = gridMap(rows, cols, false);
  const nameOf = (cell: number) => map.cells[cell].name;

  const ownerOf = (state: DarkState, factionId: string): number | null => {
    const holder = Object.entries(state.playerFactionMap).find(([, id]) => id === factionId);
    return holder ? Number(holder[0]) : null;
  };
  const colorOf = (state: DarkState, factionId: string) =>
    state.factions.find(f => f.id === factionId)!.color;
  const show = (state: DarkState, piece: Piece): OpenPiece =>
    piece.isRevealed
      ? {
          owner: ownerOf(state, piece.factionId),
          color: colorOf(state, piece.factionId),
          kind: piece.type,
        }
      : HIDDEN;
  const write = (state: DarkState, piece: Piece) =>
    nameColor(colorOf(state, piece.factionId)) + nameOfPiece(piece);

  const describe = (view: DarkState, action: Action) => {
    if (action.type === 'flip') {
      return { text: words().flips(nameOf(action.pieceIndex)), flip: action.pieceIndex };
    }
    const { fromIndex: from, toIndex: to } = action;
    const text = t.programs.goes(write(view, view.board[from]!), nameOf(from), nameOf(to));
    const target = view.board[to];
    if (!target) return { text, from, to };
    return {
      text: t.programs.takes(text, write(view, target)),
      from,
      to,
      takes: show(view, target),
    };
  };

  return {
    id: mode.id,
    get name() {
      return mode.name;
    },
    stateVersion: 1,
    playerCounts: [mode.playerCount],
    canLookAhead: true,
    mostSteps,

    start(_players, random) {
      const match = toState(createInitialMatch(mode));
      const places = match.board.flatMap((piece, i) => (piece ? [i] : []));
      // Dealt again with the numbers given, so that a game can be repeated. The usual ids spell
      // out side and type; these say only where a piece began.
      const pieces = places.map(i => match.board[i]!);
      pieces.sort((a, b) => (a.id < b.id ? -1 : 1));
      const board = [...match.board];
      places.forEach((place, i) => {
        const pick = i + Math.floor(random() * (pieces.length - i));
        [pieces[i], pieces[pick]] = [pieces[pick], pieces[i]];
        board[place] = { ...pieces[i], id: `piece-${place}` };
      });
      return { ...match, board };
    },

    playersToAct: state => (state.status === 'ended' ? [] : [state.currentPlayerIndex]),

    legalActions(state, player) {
      if (state.status === 'ended' || player !== state.currentPlayerIndex) return [];
      const { captures, moves, flips } = getLegalMoves(toMatch(state));
      return [
        ...captures.map(move => ({ type: 'capture' as const, ...move })),
        ...moves.map(move => ({ type: 'move' as const, ...move })),
        ...flips.map(pieceIndex => ({ type: 'flip' as const, pieceIndex })),
      ];
    },

    apply(state, player, action) {
      if (player !== state.currentPlayerIndex) throw new Error('Not the turn of this player');
      return toState(executeAction(toMatch(state), action));
    },

    result: state =>
      state.status === 'ended'
        ? {
            winner: state.winner === null ? null : ownerOf(state, state.winner),
            reason: words().endReasons[state.endReason!],
          }
        : null,

    /**
     * Everybody knows which pieces are still hidden, only not where. So the hidden ones are laid
     * out again in a fixed order: the same for every deal that looks alike from outside, and
     * still a position that the rules and the computers can work with.
     */
    viewFor(state) {
      const hidden = state.board.filter((p): p is Piece => p !== null && !p.isRevealed);
      const kinds = hidden
        .map(({ type, factionId, glyph }) => ({ type, factionId, glyph }))
        .sort((a, b) => {
          const [first, second] = [a, b].map(k => `${k.factionId} ${k.type} ${k.glyph}`);
          return first < second ? -1 : first > second ? 1 : 0;
        });
      return {
        ...state,
        board: state.board.map(piece =>
          piece && !piece.isRevealed ? { ...piece, ...kinds.shift()! } : piece
        ),
      };
    },

    chooseAction: (view, _player, level, { random, isPastDeadline, recent, style }) => {
      const options = {
        random,
        isPastDeadline,
        style,
        recentBoards: (recent as DarkState[]).map(({ board }) => board),
      };
      return level === 'master'
        ? chooseMasterAction(toMatch(view), options)
        : chooseComputerAction(toMatch(view), level, options);
    },

    map: () => map,

    read(view) {
      const unseen: (OpenPiece & { count: number })[] = [];
      for (const piece of view.board) {
        if (!piece || piece.isRevealed) continue;
        const { owner, color, kind } = show(view, { ...piece, isRevealed: true });
        const known = unseen.find(u => u.color === color && u.kind === kind);
        if (known) known.count++;
        else unseen.push({ owner, color, kind, count: 1 });
      }
      return {
        cells: view.board.map(piece => piece && show(view, piece)),
        countdown: view.movesWithoutCapture,
        unseen,
        sides: Object.keys(view.playerFactionMap).map(player => {
          const id = view.playerFactionMap[Number(player)];
          if (id === null) return { color: null, isOut: false, score: 0, pieces: 0 };
          return {
            color: colorOf(view, id),
            isOut: !view.activeFactions.includes(id),
            score: view.capturedByFaction[id].length,
            pieces: view.board.filter(piece => piece?.factionId === id).length,
          };
        }),
      };
    },

    describeMove: (view, _player, action) => describe(view, action),

    describeEvent(before, after, _player, action) {
      const { eliminatedFactionIds, piece } = after.lastAction!;
      const out = eliminatedFactionIds.map(id => ownerOf(after, id)!);
      const event = { ...describe(before, action), ...(out.length > 0 && { out }) };
      if (action.type !== 'flip') return event;
      return {
        ...event,
        text: words().turnedOut(event.text, write(after, piece)),
        shown: show(after, piece),
      };
    },

    draw: view =>
      drawGrid(
        view.board.map(p => (p === null ? '．．' : p.isRevealed ? write(view, p) : '？？')),
        cols,
        2
      ),

    get fields() {
      return words().fields(rows, cols);
    },

    rules: () => (isThree ? words().threeRules : [...words().twoRules, words().quietRule]),
  };
}

export const threeKingdoms = createDarkChess(GAME_MODES.threeKingdoms, 2000);
export const classic = createDarkChess(GAME_MODES.classic, 2000);
