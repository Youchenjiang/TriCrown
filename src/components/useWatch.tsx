/**
 * useWatch - What a game needs on its screen while only computers play it, from the start or since
 * the last person was knocked out: it can be stopped and goes at the chosen speed.
 */

import React, { useCallback, useState } from 'react';
import { t } from '../i18n';
import { IconButton } from './IconButton';
import { KeepAwake } from './KeepAwake';
import { SpeedButton } from './SpeedButton';

interface WatchOptions {
  gameId: number;
  /** Nobody who holds the phone plays, or plays any longer */
  isLookingOn: boolean;
  isEnded: boolean;
  /** Told the name of a button after a long press */
  onName: (label: string) => void;
}

interface Watch {
  isPaused: boolean;
  /** In place of the buttons that only help somebody who plays; null when a person does */
  buttons: React.ReactElement | null;
}

export function useWatch({ gameId, isLookingOn, isEnded, onName }: WatchOptions): Watch {
  /** The next game goes on by itself */
  const [pausedGameId, setPausedGameId] = useState<number | null>(null);
  const isPaused = isLookingOn && pausedGameId === gameId;
  return {
    isPaused,
    buttons: isLookingOn ? (
      <>
        {/* Nobody touches the screen meanwhile */}
        {!isPaused && !isEnded && <KeepAwake />}
        <IconButton
          icon={isPaused ? 'play' : 'pause'}
          label={isPaused ? t.common.play : t.common.pause}
          disabled={isEnded}
          onPress={() => setPausedGameId(isPaused ? null : gameId)}
          onName={onName}
        />
        <SpeedButton />
      </>
    ) : null,
  };
}

/**
 * Whether it is still to be said that everybody here is out. A game that was opened with them out
 * already has no news.
 */
export function useOutNews(gameId: number, isOut: boolean) {
  const [toldGameId, setToldGameId] = useState(isOut ? gameId : null);
  const onTold = useCallback(() => setToldGameId(gameId), [gameId]);
  return { isNews: isOut && toldGameId !== gameId, onTold };
}
