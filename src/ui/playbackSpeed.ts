/**
 * How fast a game goes by for whoever only looks on, now or afterwards. Boards ask for it, so that
 * pieces keep up; while a person plays it is always 1.
 */

import { createContext, useContext, useRef } from 'react';

/** In the order one press after the other brings them, beginning with the usual one */
export const SPEEDS = [1, 2, 4, 0.5];

export const nextSpeed = (speed: number): number =>
  SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];

export const PlaybackSpeedContext = createContext(1);
export const usePlaybackSpeed = (): number => useContext(PlaybackSpeedContext);

/** The same for animations that begin later and are not to begin again when it changes */
export function useLatestSpeed(): React.MutableRefObject<number> {
  const speed = usePlaybackSpeed();
  const latest = useRef(speed);
  latest.current = speed;
  return latest;
}
