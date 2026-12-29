/**
 * Who sits where: the person holding the phone, and whoever they play with
 */

import type { AnyLevel, Level } from '../games/types';

/** Everyone who can take part. A computer is written as its level. */
export type Player =
  | 'you'
  /** Plays on this phone too */
  | 'friend'
  /** Plays on another phone */
  | 'guest'
  | AnyLevel;
export type Seat = Player | 'empty';

/** The near seat: whoever holds the phone, or a computer while they only watch */
export type OwnSeat = 'you' | AnyLevel;

/** Everybody in the order they play, starting with the near seat */
export const playersAt = (others: Seat[], own: OwnSeat = 'you'): Player[] => [
  own,
  ...others.filter((seat): seat is Player => seat !== 'empty'),
];

/** What every game has */
export const LEVELS: Level[] = ['easy', 'normal', 'hard'];
export const ALL_LEVELS: AnyLevel[] = [...LEVELS, 'master'];

export const isComputer = (seat: Seat): seat is AnyLevel => (ALL_LEVELS as Seat[]).includes(seat);
export const computersIn = (seats: Seat[]): AnyLevel[] => seats.filter(isComputer);

/** Whether somebody holding this phone plays for that seat */
export const playsHere = (seat: Seat): boolean => seat === 'you' || seat === 'friend';

/** Only computers play, and whoever holds the phone looks on */
export const isWatched = (seats: Seat[]): boolean => seats.length > 0 && seats.every(isComputer);

/** Watching is for games without anybody else, so computers take the other seats too */
export const othersBeside = (own: OwnSeat, others: Seat[]): Seat[] =>
  own === 'you'
    ? others
    : others.map(seat => (seat === 'empty' || isComputer(seat) ? seat : 'normal'));
/** Whoever holds the phone plays too as soon as other people do */
export const ownBeside = (own: OwnSeat, other: Seat): OwnSeat =>
  other === 'empty' || isComputer(other) ? own : 'you';

/** The player this phone belongs to, or null when people share it or only watch */
export const ownPlayer = (seats: Seat[]): number | null =>
  seats.includes('friend') || !seats.includes('you') ? null : seats.indexOf('you');

/** One person facing only computers: the only games with a winning and a losing side for them */
export const isSolo = (seats: Seat[]): boolean =>
  seats.includes('you') &&
  computersIn(seats).length > 0 &&
  seats.every(seat => seat === 'you' || seat === 'empty' || isComputer(seat));

/** Whether the game needs other phones */
export const needsRoom = (seats: Seat[]): boolean => seats.includes('guest');

/** Two computers can go for the same person */
export const canTeamUp = (seats: Seat[]): boolean => computersIn(seats).length === 2;

const SEATS: unknown[] = ['you', 'friend', 'guest', 'empty', ...ALL_LEVELS];

/** Players of a stored game, or null. Older games say who is a person, and one level for all. */
export function readPlayers(seats: unknown, level: unknown): Player[] | null {
  if (!Array.isArray(seats) || seats.length === 0) return null;
  const computer = LEVELS.find(known => known === level) ?? 'normal';
  const players = seats.map((seat, player) =>
    seat === 'computer' ? computer : seat === 'human' ? (player === 0 ? 'you' : 'friend') : seat
  );
  return players.every(player => player !== 'empty' && SEATS.includes(player)) ? players : null;
}

/** The near seat from the settings, which older versions do not have */
export const readOwn = (own: unknown, others: Seat[]): OwnSeat =>
  ALL_LEVELS.find(
    level => level === own && others.every(seat => seat === 'empty' || isComputer(seat))
  ) ?? 'you';

interface SavedChoices {
  others?: unknown;
  /** Before every seat had its own choice */
  modeId?: unknown;
  opponent?: unknown;
  level?: unknown;
}

/** The two seats beside the person, from the stored settings of this version or an older one */
export function readOthers({ others, modeId, opponent, level }: SavedChoices): Seat[] {
  if (Array.isArray(others)) {
    const isUsable =
      others.length === 2 &&
      others.every(seat => seat !== 'you' && SEATS.includes(seat)) &&
      others.some(seat => seat !== 'empty');
    return isUsable ? others : ['normal', 'normal'];
  }
  const other = opponent === 'people' ? 'friend' : LEVELS.find(known => known === level);
  return [other ?? 'normal', modeId === 'classic' ? 'empty' : (other ?? 'normal')];
}
