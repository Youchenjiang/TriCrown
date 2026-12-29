/**
 * Somebody's own computer as an opponent of the person: it sits where another phone would, and
 * gets to see no more than that phone
 */

import type { OpenEvent, OpenTurn } from '../../bots/format';
import type { DarkState } from '../../bots/games/darkChess';
import type { OpenGame } from '../../bots/openGame';
import { Foul, createLookingTurn, readAnswer } from '../../bots/referee';
import { SittingProgram, seatProgram } from '../../bots/sandbox/host';
import type { Mistake, Move, Sitter } from '../../bots/sandbox/messages';
import { toStyle } from '../../bots/character';
import type { Match } from '../../core/types';
import { DARK_CHESS, findGame } from '../../games';
import { useBoardGames } from '../../store/boardGames';
import { useGameStore } from '../../store/gameStore';
import { Guests, useOnlineStore } from '../../store/onlineStore';
import type { RoomGame } from '../../store/roomGames';
import { useOwnComputer } from '../../store/ownComputer';
import { Player, playsHere } from '../../store/seats';
import type { OwnTable } from './tables';
import type { Own } from './useContest';

/** Long enough to follow the last move before the next one */
const PAUSE_MS = { slow: 1300, normal: 700, fast: 400 };
/** As for the app's own computers */
const THINKING_LIMIT_MS = 400;
const RECENT = 13;
const UNREACHABLE: Mistake = { message: '沒開起來，請連上網路再試', line: null, turn: null };

interface Known {
  seats: Player[];
  /** One position more than there are moves */
  positions: unknown[];
  moves: Move[];
}

function toState(match: Match): DarkState {
  const state: Partial<Match> = { ...match };
  delete state.mode;
  return state as DarkState;
}

function toMove({ lastAction }: Match): Move {
  const { type, playerIndex: player, fromIndex, toIndex } = lastAction!;
  const action = type === 'flip' ? { type, pieceIndex: toIndex } : { type, fromIndex, toIndex };
  return { player, action };
}

/** The game on the screen, in terms of the games for programs */
function look(homeId: string): Known | null {
  if (homeId === DARK_CHESS) {
    const { match, history, seats, isApart } = useGameStore.getState();
    if (!match || !isApart) return null;
    const matches = [...history, match];
    return { seats, positions: matches.map(toState), moves: matches.slice(1).map(toMove) };
  }
  const play = useBoardGames.getState().apart?.play;
  if (play?.gameId !== homeId) return null;
  return {
    seats: play.seats,
    positions: [...play.steps.map(({ before }) => before), play.state],
    moves: play.steps.map(({ player, action }) => ({ player, action })),
  };
}

/** What this player gets to see, with everything the others did since they last played */
function turnFor(game: OpenGame, { seats, positions, moves }: Known, you: number): OpenTurn {
  const view = (step: number) => game.viewFor(positions[step], you);
  const since = moves.map(({ player }) => player).lastIndexOf(you) + 1;
  const news = moves.slice(since).map(({ player, action }, i): OpenEvent => {
    const seen = game.describeEvent(view(since + i), view(since + i + 1), player, action);
    return { player, ...seen };
  });
  const step = moves.length;
  const turn = createLookingTurn(game, seats.length, view(step), you, step, news);
  return JSON.parse(JSON.stringify(turn));
}

/** How long the board still shows the latest move */
function showingMs(homeId: string, { seats, positions, moves }: Known): number {
  const last = moves[moves.length - 1];
  const showing =
    last &&
    findGame(homeId)?.showingOf?.(
      positions[moves.length - 1],
      last.player,
      last.action,
      playsHere(seats[last.player])
    );
  return showing?.ms ?? 0;
}

/** Begins a game of the person against these; their own computers play as `own` says */
export function playAgainst(table: OwnTable, others: Sitter[], own: Own): void {
  const { homeId, board, players } = table;
  // The app itself says when a game is over
  const game: OpenGame = { ...table.game, mostSteps: Infinity };
  const seats: Player[] = ['you', ...others.map(other => (other === 'own' ? 'guest' : other))];
  let program: SittingProgram | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Changes with every move, so that an answer to an earlier position is not played */
  let now = 0;

  const giveUp = (mistake: Mistake | null) => {
    useOnlineStore.getState().leave();
    useOwnComputer.setState({ mistake: mistake ?? UNREACHABLE });
  };
  /** Of every game anew: a program may keep things in mind, and its seat changes */
  const seat = (known: Known) => {
    program?.stop();
    program = null;
    if (!('code' in own)) return;
    program = seatProgram(
      {
        code: own.code,
        gameId: game.id,
        board,
        players,
        map: game.map(players),
        seats: known.seats.flatMap((player, i) => (player === 'guest' ? [i] : [])),
      },
      giveUp
    );
  };

  const think = async (known: Known, you: number): Promise<unknown> => {
    const position = known.positions[known.positions.length - 1];
    const view = game.viewFor(position, you);
    if (!('code' in own)) {
      const { level, character } = own.habits;
      const deadline = Date.now() + THINKING_LIMIT_MS;
      return game.chooseAction(view, you, level, {
        random: Math.random,
        isPastDeadline: () => Date.now() > deadline,
        recent: known.positions.slice(-RECENT, -1).map(earlier => game.viewFor(earlier, you)),
        style: toStyle(game.id, character),
      });
    }
    const turn = turnFor(game, known, you);
    const answer = await program!.ask(you, turn, game.canLookAhead ? view : null);
    try {
      return readAnswer(game, view, you, answer);
    } catch (error) {
      if (!(error instanceof Foul)) throw error;
      giveUp({ message: error.message, line: null, turn });
      return null;
    }
  };

  const goOn = async (roomGame: RoomGame, known: Known, step: number) => {
    const position = known.positions[known.positions.length - 1];
    const you = game.playersToAct(position).find(player => known.seats[player] === 'guest');
    if (you === undefined || roomGame.look()?.isEnded) return;
    const action = await think(known, you);
    if (step !== now || action === null) return;
    const wait = PAUSE_MS[useGameStore.getState().pace] + showingMs(homeId, known);
    timer = setTimeout(() => {
      if (step === now) roomGame.playFor(you, action, known.moves.length);
    }, wait);
  };

  const guests: Guests = {
    onChange: roomGame => {
      const known = look(homeId);
      if (!known) return;
      clearTimeout(timer);
      now++;
      if (known.moves.length === 0) seat(known);
      goOn(roomGame, known, now);
    },
    leave: () => {
      clearTimeout(timer);
      now++;
      program?.stop();
    },
  };
  useOwnComputer.setState({ mistake: null });
  useOnlineStore.getState().playWith(homeId, seats, guests, board);
}
