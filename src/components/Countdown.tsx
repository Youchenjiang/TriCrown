/**
 * Countdown - Actions left without a capture before the game ends; a press says what that is about
 */

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { COLORS, MAX_FONT_SCALE, ONE_LINE } from '../ui/theme';

interface CountdownProps {
  left: number;
  isNear: boolean;
  /** What happens then: 結算 or 和棋 */
  end: string;
  /** Leaves that out where there is little room */
  isShort?: boolean;
  onPress: () => void;
}

export const Countdown: React.FC<CountdownProps> = ({
  left,
  isNear,
  end,
  isShort = false,
  onPress,
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`再 ${left} 步沒人吃子就${end}`}
    onPress={onPress}
    style={styles.area}
  >
    <Text
      {...ONE_LINE}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[styles.text, isNear && styles.near]}
    >
      {`再 ${left} 步${isShort ? '' : end}`}
    </Text>
  </Pressable>
);

const styles = StyleSheet.create({
  area: { flex: 1, minHeight: 44, justifyContent: 'center' },
  text: { fontSize: 13, textAlign: 'center', color: COLORS.textMuted },
  near: { fontWeight: 'bold', color: COLORS.warning },
});
