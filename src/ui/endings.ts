/**
 * How a game ended for whoever looks at this phone. The same end is a party on one phone and a
 * bow to somebody else on another.
 */

import type { ComputerLevel } from '../core/ComputerPlayer';
import type { FactionColor } from '../core/types';
import { Player, isComputer, isWatched, playsHere } from '../store/seats';
import { getPlayerNames } from './labels';

export type EndingKind =
  /** The only person at this phone won */
  | 'own'
  /** One of several people who share this phone won */
  | 'friend'
  | 'computer'
  /** Somebody at another phone won */
  | 'rival'
  /** Nobody here or anywhere played, so there is nothing to be sad about */
  | 'watched'
  | 'draw';

export interface EndingSide {
  color: FactionColor;
  isWinner: boolean;
  /** Of a computer */
  level: ComputerLevel | null;
  /** Somebody at this phone played it */
  isHere: boolean;
}

export interface Ending {
  kind: EndingKind;
  title: string;
  /** In the order of play */
  sides: EndingSide[];
}

const COLORS: FactionColor[] = ['red', 'green', 'black'];

function kindOf(seats: Player[], winner: number | null): EndingKind {
  if (winner === null) return 'draw';
  if (isWatched(seats)) return 'watched';
  if (isComputer(seats[winner])) return 'computer';
  if (!playsHere(seats[winner])) return 'rival';
  return seats.filter(playsHere).length > 1 ? 'friend' : 'own';
}

/** `colors` has one for every player; one who never got a side gets a colour that is left */
export function endingOf(
  seats: Player[],
  winner: number | null,
  colors: (FactionColor | null | undefined)[]
): Ending {
  const free = COLORS.filter(color => !colors.includes(color));
  return {
    kind: kindOf(seats, winner),
    title: winner === null ? '和棋' : `${getPlayerNames(seats)[winner]}贏了！`,
    sides: seats.map((seat, player) => ({
      color: colors[player] ?? free.shift()!,
      isWinner: player === winner,
      level: isComputer(seat) ? seat : null,
      isHere: playsHere(seat),
    })),
  };
}
