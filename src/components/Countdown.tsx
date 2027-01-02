/**
 * Countdown - Actions left without a capture before the game ends; a press says what that is about
 */

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import { COLORS, MAX_FONT_SCALE, ONE_LINE } from '../ui/theme';

interface CountdownProps {
  left: number;
  isNear: boolean;
  /** Then whoever took the most wins, instead of nobody */
  isCounted: boolean;
  /** Leaves that out where there is little room */
  isShort?: boolean;
  onPress: () => void;
}

export const Countdown: React.FC<CountdownProps> = ({
  left,
  isNear,
  isCounted,
  isShort = false,
  onPress,
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={t.darkChess.countdownSpoken(left, isCounted)}
    onPress={onPress}
    style={styles.area}
  >
    <Text
      {...ONE_LINE}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[styles.text, isNear && styles.near]}
    >
      {isShort ? t.darkChess.countdownShort(left) : t.darkChess.countdown(left, isCounted)}
    </Text>
  </Pressable>
);

const styles = StyleSheet.create({
  area: { flex: 1, minHeight: 44, justifyContent: 'center' },
  text: { fontSize: 13, textAlign: 'center', color: COLORS.textMuted },
  near: { fontWeight: 'bold', color: COLORS.warning },
});
