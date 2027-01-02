/**
 * What the parts of the sandbox say to each other
 *
 * The page makes a frame that the browser treats as a stranger: no origin, no network. In it run
 * pairs of workers. The referee holds the game and the app's computers; the program somebody
 * pasted sits alone in the other one and hears nothing but its own turns. They share one
 * channel, and the frame can put an end to either at any time.
 */

import type { AnyLevel } from '../../games/types';
import type { Habits } from '../character';
import type { OpenMap, OpenTurn } from '../format';
import type { TableReport } from '../series';

/** What a computer of somebody's own plays by: a program, or habits */
export type Own = { code: string } | { habits: Habits };

/** Who plays: somebody's own computer, each with what it plays by, or one of the app's */
export type Sitter = Own | AnyLevel;

export const hasProgram = (sitter: Sitter): sitter is { code: string } =>
  typeof sitter === 'object' && 'code' in sitter;

export interface SeriesRequest {
  /** Of the page: the frame shares nothing with it, and says things to people too */
  language: string;
  gameId: string;
  /** One of the boards of a game that has several */
  board?: string;
  /** Who plays: as many as there are players. They change seats from one game to the next. */
  sitters: Sitter[];
  games: number;
  /** What the page fetched for the masters, if one of them plays (src/games/learning.ts) */
  learned?: { gameId: string; all: object };
  /** Games played side by side */
  lanes: number;
}

/** What went wrong, for the person who wrote the program and for the AI that is to mend it */
export interface Mistake {
  message: string;
  /** Line of the pasted program, from 1, when it is known */
  line: number | null;
  /** The turn it was thinking about */
  turn: OpenTurn | null;
}

export interface Move {
  player: number;
  action: unknown;
}

/**
 * How a game goes: where it begins and every move, which is enough to show it again, because the
 * rules leave nothing to chance after the beginning
 */
export type FromReferee =
  | { type: 'begin'; gameNumber: number; start: unknown }
  | { type: 'moves'; gameNumber: number; moves: Move[] }
  | { type: 'game'; gameNumber: number; report: TableReport; mistake: Mistake | null };

/** Programs take seats in a game that the page itself runs: one worker for each */
export interface SittingRequest {
  language: string;
  gameId: string;
  board?: string;
  players: number;
  map: OpenMap;
  programs: { seat: number; code: string }[];
}

export type FromFrame =
  | { type: 'ready' }
  | FromReferee
  /** The programs have their seats and can be asked */
  | { type: 'seated' }
  | { type: 'answer'; seat: number; answer: unknown }
  | { type: 'mistake'; seat: number; mistake: Mistake }
  | { type: 'done' };

export type ToFrame =
  | { type: 'start'; request: SeriesRequest }
  | { type: 'sit'; request: SittingRequest }
  | { type: 'ask'; seat: number; turn: OpenTurn; view: unknown }
  | { type: 'stop' };

export type ToReferee =
  | { type: 'play'; request: SeriesRequest; gameNumber: number; ports: MessagePort[] }
  /** The program did not even load */
  | { type: 'broken'; message: string; line: number | null };

export type ToProgram =
  | {
      type: 'begin';
      language: string;
      gameId: string;
      board?: string;
      players: number;
      map: OpenMap;
    }
  | { type: 'turn'; number: number; turn: OpenTurn; view: unknown };

/** Anything at all may come from there, whatever this says */
export type FromProgram =
  | { type: 'ready'; number: 0 }
  | { type: 'answer'; number: number; answer: unknown }
  | { type: 'error'; number: number; message: string; line: number | null };
