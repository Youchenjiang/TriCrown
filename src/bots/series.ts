/**
 * Many games in a row between one player from outside and the app's own computers
 * Pure TypeScript - NO React dependencies
 */

import type { AnyLevel, Style } from '../games/types';
import type { OpenTurn } from './format';
import type { OpenGame } from './openGame';
import { Foul, Referee } from './referee';

/** Thinking time of the app's computers per move while many games are played */
export const SERIES_THINKING_MS = 40;

export interface Challenger {
  /** Called once per game, before its first move */
  begin?(game: OpenGame, players: number, you: number): void | Promise<void>;
  /** The answer to a turn; `view` is only for looking ahead and shows nothing more */
  answer(turn: OpenTurn, view: unknown): unknown;
}

export interface GameReport {
  seat: number;
  /** `foul`: the player from outside made a mistake that ended the game, and lost */
  outcome: 'win' | 'draw' | 'loss' | 'foul';
  winner: number | null;
  reason: string;
  steps: number;
}

interface TableOptions {
  game: OpenGame;
  random: () => number;
  thinkingMs?: number;
  /** After every move, and once before the first, for whoever wants to show the game */
  onStep?(referee: Referee): void;
}

export interface TableReport {
  winner: number | null;
  /** Who made a mistake that ended the game */
  foul: number | null;
  reason: string;
  steps: number;
}

/** One of the app's computers, with or without habits of its own */
export interface Computer {
  level: AnyLevel;
  style?: Style;
}

/** One game between anybody, in the order of play: players from outside, and computers */
export async function playTable(
  sitters: (Challenger | Computer)[],
  { game, random, thinkingMs = SERIES_THINKING_MS, onStep }: TableOptions
): Promise<TableReport> {
  const players = sitters.length;
  const referee = new Referee(game, players, random);
  onStep?.(referee);
  /** Whose fault it would be */
  let asked = 0;
  try {
    for (const [seat, sitter] of sitters.entries()) {
      asked = seat;
      if ('answer' in sitter) await sitter.begin?.(game, players, seat);
    }
    for (let player = referee.toAct; player !== null; player = referee.toAct) {
      const sitter = sitters[player];
      asked = player;
      if ('level' in sitter) {
        referee.playComputer(player, sitter.level, thinkingMs, sitter.style);
      } else {
        const answer = await sitter.answer(referee.turnFor(player), referee.viewFor(player));
        referee.answer(player, answer);
      }
      onStep?.(referee);
    }
  } catch (error) {
    if (!(error instanceof Foul)) throw error;
    return { winner: null, foul: asked, reason: error.message, steps: referee.step };
  }
  return { ...referee.result!, foul: null, steps: referee.step };
}

interface Options extends TableOptions {
  players: number;
  level: AnyLevel;
  /** Where the player from outside sits */
  seat: number;
}

/**
 * Everybody sits in every seat equally often, because who goes first matters in most games. Every
 * other round they sit the other way around, because so does who comes after whom.
 */
export function seatOf(gameNumber: number, players: number, place = 0): number {
  const isTurned = Math.floor(gameNumber / players) % 2 === 1;
  return ((isTurned ? players - place : place) + gameNumber) % players;
}

/** One player from outside against computers of one level */
export async function playGame(
  challenger: Challenger,
  { players, level, seat, ...options }: Options
): Promise<GameReport> {
  const sitters = Array.from({ length: players }, (_, i) => (i === seat ? challenger : { level }));
  const { winner, foul, reason, steps } = await playTable(sitters, options);
  const outcome =
    foul !== null ? 'foul' : winner === null ? 'draw' : winner === seat ? 'win' : 'loss';
  return { seat, outcome, winner, reason, steps };
}
