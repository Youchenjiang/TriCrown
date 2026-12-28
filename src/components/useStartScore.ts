import { useCallback, useRef, useState } from 'react';
import type { Tally } from '../store/scoreStore';

interface Course {
  gameId: number;
  /** Nothing has been played yet */
  isAtStart: boolean;
  isEnded: boolean;
  tallies: Tally[] | null;
  /** The game before is still being played out behind this one, and has yet to be counted */
  isExpected: boolean;
}

/**
 * The score a game began with, for as long as it is to be told: not in a first game, whose own
 * end is what begins the score, nor in a game this screen did not see begin.
 */
export function useStartScore({ gameId, isAtStart, isEnded, tallies, isExpected }: Course) {
  const start = useRef<Pick<Course, 'gameId' | 'tallies' | 'isExpected'> | null>(null);
  const isIncomplete = start.current?.gameId === gameId && start.current.isExpected;
  if (isAtStart || isIncomplete) start.current = { gameId, tallies, isExpected };
  const [toldGameId, setToldGameId] = useState<number | null>(null);
  const onTold = useCallback(() => setToldGameId(gameId), [gameId]);

  const isToTell =
    start.current?.gameId === gameId && toldGameId !== gameId && !isEnded && !isExpected;
  return { startTallies: isToTell ? start.current!.tallies : null, onTold };
}
