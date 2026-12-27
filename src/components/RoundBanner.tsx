/**
 * RoundBanner - Which game in a row this is and how everybody stands, for a moment at its start.
 * Nobody has to wait for it: presses go through to the board.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Player, isComputer } from '../store/seats';
import { Tally, countGames } from '../store/scoreStore';
import { describeTally } from '../ui/labels';
import { COLORS, MAX_FONT_SCALE } from '../ui/theme';
import { Icon } from './IconButton';
import { BOT_ICONS } from './SeatView';

const SHOWN_MS = 2400;
const FADE_MS = 200;

interface RoundBannerProps {
  names: string[];
  seats: Player[];
  tallies: Tally[];
  /** Seen; it does not come back when the board was covered in between */
  onDone: () => void;
}

export const RoundBanner: React.FC<RoundBannerProps> = props => {
  // What was true at the start
  const [{ names, seats, tallies, onDone }] = useState(props);
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const fade = (toValue: number) =>
      Animated.timing(opacity, { toValue, duration: FADE_MS, useNativeDriver: true }).start();
    fade(1);
    const timers = [setTimeout(() => fade(0), SHOWN_MS), setTimeout(onDone, SHOWN_MS + FADE_MS)];
    return () => timers.forEach(clearTimeout);
  }, [opacity, onDone]);

  return (
    <View pointerEvents="none" style={styles.over}>
      <Animated.View
        testID="round-banner"
        accessibilityLiveRegion="polite"
        style={[styles.banner, { opacity }]}
      >
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.round}>
          {`第 ${countGames(tallies) + 1} 局`}
        </Text>
        {names.map((name, player) => {
          const seat = seats[player];
          return (
            <View key={name} style={styles.row}>
              <View style={styles.who}>
                {isComputer(seat) && (
                  <Icon name={BOT_ICONS[seat]} size={19} color={COLORS.accentText} />
                )}
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.name}>
                  {name}
                </Text>
              </View>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.score}>
                {describeTally(tallies[player])}
              </Text>
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  over: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    gap: 4,
    borderRadius: 18,
    backgroundColor: 'rgba(45, 30, 16, 0.94)',
  },
  round: {
    marginBottom: 4,
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.accentText,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 20 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { fontSize: 17, color: COLORS.accentText },
  score: { fontSize: 17, fontWeight: 'bold', color: COLORS.accentText },
});
