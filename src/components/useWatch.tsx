/**
 * useWatch - What a game needs on its screen while only computers play it: it can be stopped and
 * goes at the chosen speed. In a game with a person it does nothing.
 */

import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { Player, isWatched as isWatchedBy } from '../store/seats';
import { IconButton } from './IconButton';
import { KeepAwake } from './KeepAwake';
import { SpeedButton } from './SpeedButton';

interface WatchOptions {
  gameId: number;
  seats: Player[];
  isEnded: boolean;
  /** Told the name of a button after a long press */
  onName: (label: string) => void;
}

interface Watch {
  isWatched: boolean;
  isPaused: boolean;
  /** How many times faster than usual everything goes */
  speed: number;
  /** In place of the buttons that only help somebody who plays; null when a person does */
  buttons: React.ReactElement | null;
}

export function useWatch({ gameId, seats, isEnded, onName }: WatchOptions): Watch {
  const chosenSpeed = useGameStore(state => state.playbackSpeed);
  /** The next game goes on by itself */
  const [pausedGameId, setPausedGameId] = useState<number | null>(null);
  const isWatched = isWatchedBy(seats);
  const isPaused = isWatched && pausedGameId === gameId;
  return {
    isWatched,
    isPaused,
    speed: isWatched ? chosenSpeed : 1,
    buttons: isWatched ? (
      <>
        {/* Nobody touches the screen meanwhile */}
        {!isPaused && !isEnded && <KeepAwake />}
        <IconButton
          icon={isPaused ? 'play' : 'pause'}
          label={isPaused ? '播放' : '暫停'}
          disabled={isEnded}
          onPress={() => setPausedGameId(isPaused ? null : gameId)}
          onName={onName}
        />
        <SpeedButton />
      </>
    ) : null,
  };
}
