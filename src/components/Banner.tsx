/**
 * Banner - News in the middle of the board for a moment. Presses go through to the board.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { COLORS } from '../ui/theme';

const FADE_MS = 200;

interface BannerProps {
  testID: string;
  /** Before it comes up */
  delayMs?: number;
  shownMs: number;
  /** Seen, and gone again */
  onDone: () => void;
  children: React.ReactNode;
}

export const Banner: React.FC<BannerProps> = ({
  testID,
  delayMs = 0,
  shownMs,
  onDone,
  children,
}) => {
  const [isUp, setIsUp] = useState(delayMs === 0);
  const opacity = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (isUp) return;
    const timer = setTimeout(() => setIsUp(true), delayMs);
    return () => clearTimeout(timer);
  }, [isUp, delayMs]);
  useEffect(() => {
    if (!isUp) return;
    const fade = (toValue: number) =>
      Animated.timing(opacity, { toValue, duration: FADE_MS, useNativeDriver: true }).start();
    fade(1);
    const timers = [
      setTimeout(() => fade(0), shownMs),
      setTimeout(() => done.current(), shownMs + FADE_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [isUp, opacity, shownMs]);

  if (!isUp) return null;
  return (
    <View pointerEvents="none" style={styles.over}>
      <Animated.View
        testID={testID}
        accessibilityLiveRegion="polite"
        style={[styles.banner, { opacity }]}
      >
        {children}
      </Animated.View>
    </View>
  );
};

export const bannerTitle = StyleSheet.create({
  text: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', color: COLORS.accentText },
}).text;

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
});
