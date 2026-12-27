/**
 * Playback - Step through a decided game, or let it play by itself
 */

import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGameStore } from '../store/gameStore';
import { gameStyles, useBoardArea } from '../ui/gameLayout';
import { PlaybackSpeedContext, nextSpeed } from '../ui/playbackSpeed';
import { COLORS } from '../ui/theme';
import { AgainButton } from './AgainButton';
import { ICON_BUTTON_SIZE, IconButton, IconName } from './IconButton';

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
  /** Cards and status line above the board */
  renderTop: (step: number) => React.ReactNode;
  renderBoard: (step: number, area: { width: number; height: number }) => React.ReactNode;
}

export const Playback: React.FC<Props> = ({
  last,
  msOf,
  firstStep,
  autoPlays = false,
  buttons,
  again,
  renderTop,
  renderBoard,
}) => {
  const { playbackSpeed: speed, setPlaybackSpeed } = useGameStore();
  const [step, setStep] = useState(firstStep);
  const [isPlaying, setIsPlaying] = useState(autoPlays);
  const { area, isMeasured, onLayout } = useBoardArea();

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
    <View style={gameStyles.screen}>
      <View style={gameStyles.header}>
        {buttons.map(button => (
          <IconButton key={button.icon} {...button} />
        ))}
        <View style={gameStyles.spacer} />
        <IconButton icon="first" label="從頭" disabled={step === 0} onPress={() => stepTo(0)} />
        <IconButton
          icon="previous"
          label="上一步"
          disabled={step === 0}
          onPress={() => stepTo(step - 1)}
        />
        <IconButton
          icon="next"
          label="下一步"
          disabled={step === last}
          onPress={() => stepTo(step + 1)}
        />
        <IconButton
          icon={isPlaying ? 'pause' : 'play'}
          label={isPlaying ? '暫停' : '播放'}
          onPress={togglePlaying}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`速度 ${speed} 倍`}
          accessibilityHint="換一個速度"
          onPress={() => setPlaybackSpeed(nextSpeed(speed))}
          style={({ pressed }) => [styles.speed, pressed && styles.pressed]}
        >
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.speedText}
          >
            {`${speed}×`}
          </Text>
        </Pressable>
      </View>

      {renderTop(step)}

      <View
        testID="board-area"
        style={[gameStyles.boardArea, !isMeasured && gameStyles.unseen]}
        onLayout={onLayout}
      >
        <PlaybackSpeedContext.Provider value={speed}>
          {renderBoard(step, area)}
        </PlaybackSpeedContext.Provider>
      </View>
      {again && <AgainButton {...again} />}
    </View>
  );
};

const styles = StyleSheet.create({
  // As wide for 0.5× as for 1×, so that no button moves
  speed: {
    width: ICON_BUTTON_SIZE,
    height: ICON_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ICON_BUTTON_SIZE / 2,
  },
  speedText: { fontSize: 17, fontWeight: 'bold', color: COLORS.accent },
  pressed: { backgroundColor: COLORS.pressed },
});
