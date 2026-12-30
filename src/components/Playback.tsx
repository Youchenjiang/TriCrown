/**
 * Playback - Step through a decided game, or let it play by itself
 */

import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { useGameStore } from '../store/gameStore';
import { gameStyles, sidewaysStyles, useBoardArea, useIsLow, useIsVeryLow } from '../ui/gameLayout';
import { PlaybackSpeedContext } from '../ui/playbackSpeed';
import { AgainButton } from './AgainButton';
import { IconButton, IconName } from './IconButton';
import { SpeedButton } from './SpeedButton';

const PLAYBACK_MS = 800;

export interface PlaybackProps {
  /** Position to begin at, 0 being the start of the game */
  firstStep: number;
  /** Start playing at once */
  autoPlays?: boolean;
  /** Ways out, on the left */
  buttons: { icon: IconName; label: string; onPress: () => void }[];
  /** Another game with the same players; left out where there is none */
  again?: { onPress: () => void; isWaiting: boolean };
}

interface Props extends PlaybackProps {
  /** The last position */
  last: number;
  /** For boards that take a while to show how a position came about */
  msOf?: (step: number) => number;
  /** For a game that can be played with the phone turned */
  turns?: boolean;
  /** What the master would have done, for games that have one */
  ask?: { isPossible: (step: number) => boolean; onPress: (step: number) => void };
  /** Cards and status line above the board, or beside it */
  renderTop: (step: number, isSideways: boolean) => React.ReactNode;
  renderBoard: (
    step: number,
    area: { width: number; height: number; isSideways: boolean }
  ) => React.ReactNode;
}

export const Playback: React.FC<Props> = ({
  last,
  msOf,
  firstStep,
  autoPlays = false,
  buttons,
  again,
  turns = false,
  ask,
  renderTop,
  renderBoard,
}) => {
  const speed = useGameStore(state => state.playbackSpeed);
  const [step, setStep] = useState(firstStep);
  const [isPlaying, setIsPlaying] = useState(autoPlays);
  const isLow = useIsLow();
  const isVeryLow = useIsVeryLow();
  const isSideways = isLow && turns;
  const { area, isMeasured, onLayout } = useBoardArea(isSideways);

  /** How much of the wait after a step is over, as it would be at the usual speed */
  const waited = useRef({ step: -1, ms: 0 });

  // One step at a time, up to the last position
  useEffect(() => {
    if (!isPlaying) return;
    if (step >= last) {
      setIsPlaying(false);
      return;
    }
    if (waited.current.step !== step) waited.current = { step, ms: 0 };
    const left = PLAYBACK_MS + (msOf?.(step) ?? 0) - waited.current.ms;
    const begin = Date.now();
    const timer = setTimeout(() => setStep(step + 1), Math.max(0, left) / speed);
    return () => {
      clearTimeout(timer);
      waited.current.ms += (Date.now() - begin) * speed;
    };
    // How long a step takes never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, step, last, speed]);

  const stepTo = (next: number) => {
    setIsPlaying(false);
    setStep(next);
  };
  const togglePlaying = () => {
    waited.current.step = -1;
    if (!isPlaying && step === last) setStep(0);
    setIsPlaying(!isPlaying);
  };

  return (
    <View style={[gameStyles.screen, isSideways && sidewaysStyles.screen]}>
      <View style={[gameStyles.header, isSideways && sidewaysStyles.header]}>
        {buttons.map(button => (
          <IconButton key={button.icon} {...button} />
        ))}
        <View style={gameStyles.spacer} />
        {ask && (
          <View style={styles.ask}>
            <IconButton
              icon="bulb"
              label={t.replay.askMaster}
              disabled={!ask.isPossible(step)}
              onPress={() => {
                stepTo(step);
                ask.onPress(step);
              }}
            />
          </View>
        )}
        <IconButton
          icon="first"
          label={t.replay.first}
          disabled={step === 0}
          onPress={() => stepTo(0)}
        />
        <IconButton
          icon="previous"
          label={t.replay.previous}
          disabled={step === 0}
          onPress={() => stepTo(step - 1)}
        />
        <IconButton
          icon="next"
          label={t.replay.next}
          disabled={step === last}
          onPress={() => stepTo(step + 1)}
        />
        <IconButton
          icon={isPlaying ? 'pause' : 'play'}
          label={isPlaying ? t.common.pause : t.common.play}
          onPress={togglePlaying}
        />
        <SpeedButton />
      </View>

      <View
        style={[
          gameStyles.side,
          isSideways && sidewaysStyles.side,
          isSideways && isVeryLow && sidewaysStyles.lowSide,
        ]}
      >
        {renderTop(step, isSideways)}
        {again && isSideways && <AgainButton {...again} />}
      </View>

      <View
        testID="board-area"
        style={[gameStyles.boardArea, !isMeasured && gameStyles.unseen]}
        onLayout={onLayout}
      >
        <PlaybackSpeedContext.Provider value={speed}>
          {renderBoard(step, { ...area, isSideways })}
        </PlaybackSpeedContext.Provider>
      </View>
      {again && !isSideways && <AgainButton {...again} />}
    </View>
  );
};

const styles = StyleSheet.create({
  /** One button more than the others have; this way they all fit on a 320 dp wide phone */
  ask: { marginHorizontal: -4 },
});
