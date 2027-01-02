/**
 * StatusLine - One line above the board: whose turn it is, a hint, or what was just played
 */

import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import { useIsVeryLow } from '../ui/gameLayout';
import { COLORS, MAX_FONT_SCALE, ONE_LINE } from '../ui/theme';

/** Height at normal text size */
const LINE_HEIGHT = 23;

interface StatusLineProps {
  /** Shown first, and stronger */
  lead?: string;
  text: string;
  /** What is read out as it changes; only what is shown if left out */
  spoken?: string;
  /** Beside the board, where a line is short and there is room for several */
  isInColumn?: boolean;
}

export const StatusLine: React.FC<StatusLineProps> = ({
  lead,
  text,
  spoken,
  isInColumn = false,
}) => {
  const scale = Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  const isVeryLow = useIsVeryLow();

  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={spoken}
      // Always the same height, so the board stays put whatever is written here
      style={[styles.line, !isInColumn && { height: Math.round(LINE_HEIGHT * scale) }]}
    >
      <Text
        {...(isInColumn ? { numberOfLines: isVeryLow ? 3 : 4 } : ONE_LINE)}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        testID="hint-text"
        style={styles.text}
      >
        {lead && (
          <Text testID="turn-text" style={styles.lead}>
            {lead}
          </Text>
        )}
        {lead && text ? t.marks.gap + text : text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  line: { justifyContent: 'center' },
  text: { fontSize: 14, textAlign: 'center', color: COLORS.textMuted },
  lead: { fontWeight: 'bold', color: COLORS.text },
});
