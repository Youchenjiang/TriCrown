/**
 * Zustand store: how often everybody has won and lost since they sat down together. It begins
 * anew with another game, with other players, and after a long break.
 */

import { create } from 'zustand';
import { recall, remember } from './storage';

export interface Tally {
  wins: number;
  losses: number;
  draws: number;
}
/** Null for somebody whose game was left before it was decided for them */
export type Outcome = 'win' | 'loss' | 'draw' | null;

const SCORE_KEY = '@tricrown:score';
/** Longer than a meal: afterwards it is another day's play */
const BREAK_MS = 4 * 60 * 60 * 1000;

/** What a decided game was for each player */
export function outcomesOf(winner: number | null, isOut: boolean[]): Outcome[] {
  // Nobody is better off than the others when all of them go at once
  const isShared = winner === null && isOut.every(Boolean);
  return isOut.map((out, player) =>
    player === winner ? 'win' : winner !== null || (out && !isShared) ? 'loss' : 'draw'
  );
}

export function addOutcomes(tallies: Tally[] | null, outcomes: Outcome[]): Tally[] {
  return outcomes.map((outcome, player) => {
    const { wins, losses, draws } = tallies?.[player] ?? { wins: 0, losses: 0, draws: 0 };
    return {
      wins: wins + Number(outcome === 'win'),
      losses: losses + Number(outcome === 'loss'),
      draws: draws + Number(outcome === 'draw'),
    };
  });
}

/** Games counted so far */
export const countGames = (tallies: Tally[] | null): number =>
  Math.max(0, ...(tallies ?? []).map(({ wins, losses, draws }) => wins + losses + draws));

/** From storage or from another phone, or null */
export function readTallies(data: unknown, playerCount?: number): Tally[] | null {
  const isTally = (tally: Partial<Tally> | null) =>
    [tally?.wins, tally?.losses, tally?.draws].every(n => Number.isInteger(n) && n! >= 0);
  if (!Array.isArray(data) || data.length === 0 || !data.every(isTally)) return null;
  if (playerCount !== undefined && data.length !== playerCount) return null;
  return data.map(({ wins, losses, draws }: Tally) => ({ wins, losses, draws }));
}

interface Score {
  /** The game, who plays it in the order of play, and what else sets it apart, between bars */
  key: string;
  /** In the order of the players */
  tallies: Tally[];
  /** When the last game ended */
  at: number;
}

interface ScoreState {
  /** Of the games on this phone alone: only the latest table */
  own: Score | null;
  /** Of the room this phone is in, as the phone that opened it counts */
  room: Tally[] | null;
  /** Games still being played out whose results are to come */
  expected: number;
  expect: (change: 1 | -1) => void;
  count: (key: string, outcomes: Outcome[]) => void;
  setRoom: (tallies: Tally[] | null) => void;
  restore: () => Promise<void>;
}

const isRecent = (score: Score) => Date.now() - score.at < BREAK_MS;

/**
 * The score at a table on this phone, or null before its first game has ended. The same players
 * keep it when they change places; two of one kind go by the order they sit in.
 */
export function ownScore(own: Score | null, key: string): Tally[] | null {
  if (!own || !isRecent(own)) return null;
  if (own.key === key) return own.tallies;
  const count = own.tallies.length;
  const [then, now] = [own.key, key].map(text => {
    const [game, ...rest] = text.split('|');
    return { table: [game, ...rest.slice(count)].join('|'), players: rest.slice(0, count) };
  });
  if (then.table !== now.table) return null;
  const left: (string | null)[] = [...then.players];
  const places = now.players.map(player => {
    const place = left.indexOf(player);
    if (place >= 0) left[place] = null;
    return place;
  });
  return places.includes(-1) ? null : places.map(place => own.tallies[place]);
}

export const useScores = create<ScoreState>((set, get) => ({
  own: null,
  room: null,
  expected: 0,

  expect: change => set({ expected: get().expected + change }),
  count: (key, outcomes) => {
    const own = { key, tallies: addOutcomes(ownScore(get().own, key), outcomes), at: Date.now() };
    set({ own });
    remember(SCORE_KEY, JSON.stringify(own));
  },
  setRoom: room => set({ room }),

  restore: async () => {
    try {
      const saved = JSON.parse((await recall(SCORE_KEY)) ?? 'null');
      const tallies = readTallies(saved?.tallies);
      if (!tallies || typeof saved.key !== 'string' || typeof saved.at !== 'number') return;
      if (!get().own) set({ own: { key: saved.key, tallies, at: saved.at } });
    } catch (error) {
      console.warn('Could not read the score', error);
    }
  },
}));
