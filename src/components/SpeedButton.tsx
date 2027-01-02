/**
 * SpeedButton - How fast a game goes by for whoever only looks on. One press after the other goes
 * through the speeds, and the choice is kept.
 */

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import { useGameStore } from '../store/gameStore';
import { nextSpeed } from '../ui/playbackSpeed';
import { COLORS } from '../ui/theme';
import { ICON_BUTTON_SIZE } from './IconButton';

export const SpeedButton: React.FC = () => {
  const { playbackSpeed: speed, setPlaybackSpeed } = useGameStore();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.replay.speed(speed)}
      accessibilityHint={t.replay.changeSpeed}
      onPress={() => setPlaybackSpeed(nextSpeed(speed))}
      style={({ pressed }) => [styles.speed, pressed && styles.pressed]}
    >
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={styles.text}>
        {`${speed}×`}
      </Text>
    </Pressable>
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
  text: { fontSize: 17, fontWeight: 'bold', color: COLORS.accent },
  pressed: { backgroundColor: COLORS.pressed },
});
