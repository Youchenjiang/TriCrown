import { useCallback, useRef, useState } from 'react';
import type { Tally } from '../store/scoreStore';

interface Course {
  gameId: number;
  /** Nothing has been played yet */
  isAtStart: boolean;
  isEnded: boolean;
  tallies: Tally[] | null;
}

/**
 * The score a game began with, for as long as it is to be told: not in a first game, whose own
 * end is what begins the score, nor in a game this screen did not see begin.
 */
export function useStartScore({ gameId, isAtStart, isEnded, tallies }: Course) {
  const start = useRef<{ gameId: number; tallies: Tally[] | null } | null>(null);
  if (isAtStart) start.current = { gameId, tallies };
  const [toldGameId, setToldGameId] = useState<number | null>(null);
  const onTold = useCallback(() => setToldGameId(gameId), [gameId]);

  const isToTell = start.current?.gameId === gameId && toldGameId !== gameId && !isEnded;
  return { startTallies: isToTell ? start.current!.tallies : null, onTold };
}
