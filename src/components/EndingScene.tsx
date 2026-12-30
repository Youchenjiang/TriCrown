/**
 * EndingScene - What is seen and heard for a moment when a game ends, before the result. How it
 * goes depends on who won, seen from this phone. A tap goes on at once.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Vibration,
  View,
  useWindowDimensions,
} from 'react-native';
import { t } from '../i18n';
import { useGameStore } from '../store/gameStore';
import type { Ending, EndingKind } from '../ui/endings';
import { SoundName, playSound } from '../ui/sounds';
import { COLORS, MAX_READING_SCALE, ONE_LINE, PIECE_PAINT } from '../ui/theme';
import { useCalmScreen } from '../ui/useCalmScreen';
import {
  CROWN_MS,
  END_MS,
  EndingFigures,
  FIGURES_HEIGHT,
  LAND_MS,
  along,
  isOnPodium,
} from './EndingFigures';

const SOUNDS: Record<EndingKind, SoundName> = {
  own: 'win',
  friend: 'party',
  computer: 'lose',
  rival: 'rival',
  watched: 'party',
  draw: 'draw',
};
/** Pauses and buzzes in turn. Only a win here is felt more than once. */
const BUZZES: Record<EndingKind, number | number[]> = {
  own: [0, 60, 80, 60, 80, 220],
  friend: [0, 60, 80, 60, 80, 220],
  computer: 120,
  rival: 120,
  watched: 60,
  draw: 60,
};
/** For whoever wants less motion, only the last picture */
const CALM_MS = 1600;
/** The largest picture of all: a browser draws it from lines, sharp at every size */
const RAYS =
  Platform.OS === 'web'
    ? require('../../assets/endings/rays.svg')
    : require('../../assets/endings/rays.png');

const GOLD = '#F6B51E';
const CREAM = '#FFF1D2';

interface Bit {
  /** From there to there across, in parts of the screen, and when */
  x: [number, number];
  from: number;
  ms: number;
  /** Heights on its way, in parts of the screen from the top */
  heights: number[];
  size: number;
  color: string;
  turns: number;
}

/** Looks like chance, but is the same every time */
const mixed = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Shot up from both lower corners */
const shotUp = (colors: string[]): Bit[] =>
  Array.from({ length: 44 }, (_, i) => {
    const isLeft = i % 2 === 0;
    const reach = 0.1 + mixed(i, 1) * 0.75;
    const top = 0.08 + mixed(i, 2) * 0.42;
    return {
      x: isLeft ? [-0.02, reach] : [1.02, 1 - reach],
      from: (i % 4 < 2 ? CROWN_MS - 60 : CROWN_MS + 560) + mixed(i, 3) * 160,
      ms: 1250,
      heights: [0.86, 0.5 + top * 0.3, top + 0.03, top, top + 0.12, top + 0.38, top + 0.75],
      size: 7 + mixed(i, 4) * 7,
      color: colors[i % colors.length],
      turns: 1 + mixed(i, 5) * 3,
    };
  });

/** Coming down all over */
const comingDown = (count: number, colors: string[]): Bit[] =>
  Array.from({ length: count }, (_, i) => {
    const x = (i + mixed(i, 1)) / count;
    return {
      x: [x, x + (mixed(i, 2) - 0.5) * 0.2],
      from: LAND_MS + mixed(i, 3) * 900,
      ms: 1450,
      heights: [-0.05, 1.05],
      size: 7 + mixed(i, 4) * 7,
      color: colors[i % colors.length],
      turns: 1 + mixed(i, 5) * 3,
    };
  });

function bitsFor({ kind, sides }: Ending): Bit[] {
  const winner = sides.find(side => side.isWinner);
  if (!winner) return [];
  // Black paint would not be seen in the dark
  const paint = winner.color === 'black' ? '#8C8279' : PIECE_PAINT[winner.color].face;
  if (kind === 'own') return shotUp([paint, GOLD, CREAM]);
  if (kind === 'friend') return comingDown(40, ['#E0584C', '#63B97C', GOLD, CREAM]);
  if (kind === 'rival') return comingDown(16, [paint, CREAM]);
  if (kind === 'watched') return comingDown(40, [paint, GOLD, CREAM]);
  return [];
}

interface ConfettiProps {
  bit: Bit;
  time: Animated.Value;
  width: number;
  height: number;
  scale: number;
}

const Confetti: React.FC<ConfettiProps> = ({
  bit: { x, from, ms, heights, size, color, turns },
  time,
  width,
  height,
  scale,
}) => (
  <Animated.View
    style={[
      styles.bit,
      { width: size * scale, height: size * scale * 1.5, backgroundColor: color },
      {
        opacity: along(time, [
          [from, 0],
          [from + 30, 1],
          [from + ms * 0.8, 1],
          [from + ms, 0],
        ]),
        transform: [
          {
            translateX: along(time, [
              [from, x[0] * width],
              [from + ms, x[1] * width],
            ]),
          },
          {
            translateY: along(
              time,
              heights.map((part, i) => [from + (ms * i) / (heights.length - 1), part * height])
            ),
          },
          {
            rotate: time.interpolate({
              inputRange: [from, from + ms],
              outputRange: ['0deg', `${turns * 360}deg`],
              extrapolate: 'clamp',
            }),
          },
        ],
      },
    ]}
  />
);

interface EndingSceneProps {
  ending: Ending;
  onDone: () => void;
}

export const EndingScene: React.FC<EndingSceneProps> = ({ ending, onDone }) => {
  const { kind, title } = ending;
  const { sounds, vibrates } = useGameStore();
  const isCalm = useCalmScreen();
  const { width, height } = useWindowDimensions();
  const time = useRef(new Animated.Value(0)).current;
  const [bits] = useState(() => bitsFor(ending));

  useEffect(() => {
    if (isCalm) {
      time.setValue(END_MS);
      const timer = setTimeout(onDone, CALM_MS);
      return () => clearTimeout(timer);
    }
    const scene = Animated.timing(time, {
      toValue: END_MS,
      duration: END_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    scene.start();
    // Not left to the animation, which another one may stop
    const timer = setTimeout(onDone, END_MS);
    return () => {
      scene.stop();
      clearTimeout(timer);
    };
    // Runs once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCalm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (sounds) playSound(SOUNDS[kind]);
      if (vibrates) Vibration.vibrate(BUZZES[kind]);
    }, LAND_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Everything grows with it, up to a tablet
  const scale = Math.max(0.85, Math.min(width / 400, height / 420, 1.7));
  const size = Math.min(width * 0.46, height * 0.27, 300);
  const rays = size * 2.6;
  return (
    <Pressable
      testID={`ending-${kind}`}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={t.result.see}
      onPress={onDone}
      style={styles.scene}
    >
      {kind === 'own' && (
        <Animated.Image
          source={RAYS}
          fadeDuration={0}
          style={{
            position: 'absolute',
            left: (width - rays) / 2,
            top: height / 2 - size * 0.55 - rays / 2,
            width: rays,
            height: rays,
            opacity: along(time, [
              [CROWN_MS - 40, 0],
              [CROWN_MS + 200, 1],
              [END_MS, 1],
            ]),
            transform: [
              {
                rotate: time.interpolate({
                  inputRange: [0, END_MS],
                  outputRange: ['0deg', '60deg'],
                }),
              },
            ],
          }}
        />
      )}
      <Animated.View
        style={[
          { width, height: size * FIGURES_HEIGHT },
          kind === 'computer' && {
            transform: [
              {
                translateX: along(time, [
                  [LAND_MS, 0],
                  [LAND_MS + 40, 9],
                  [LAND_MS + 100, -8],
                  [LAND_MS + 160, 6],
                  [LAND_MS + 220, -4],
                  [LAND_MS + 280, 0],
                ]),
              },
            ],
          },
        ]}
      >
        <EndingFigures {...{ ending, time, size, width }} />
      </Animated.View>
      <Animated.Text
        {...ONE_LINE}
        maxFontSizeMultiplier={MAX_READING_SCALE}
        style={[
          styles.title,
          {
            fontSize: 42 * scale,
            opacity: along(time, [
              [CROWN_MS - 160, 0],
              [CROWN_MS - 60, 1],
            ]),
            transform: [
              {
                scale: along(time, [
                  [CROWN_MS - 160, 0.4],
                  [CROWN_MS, 1.14],
                  [CROWN_MS + 120, 1],
                ]),
              },
            ],
          },
        ]}
      >
        {title}
      </Animated.Text>
      {!isCalm && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {bits.map((bit, i) => (
            <Confetti key={i} {...{ bit, time, width, height, scale }} />
          ))}
        </View>
      )}
    </Pressable>
  );
};

/** Width of a piece in the picture above the result */
const PICTURE_SIZE = 92;

/** How they stood in the end, for the result */
export const EndingPicture: React.FC<{ ending: Ending }> = ({ ending }) => {
  const size = PICTURE_SIZE;
  const time = useRef(new Animated.Value(END_MS)).current;
  const isRow = ending.kind === 'draw';
  const width = size * 2.2;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.picture, { width, height: size * (isRow ? 0.36 : pictureHeight(ending)) }]}
    >
      <EndingFigures {...{ ending, time, size, width }} />
    </View>
  );
};

/** With the crown on top */
const pictureHeight = ({ kind, sides }: Ending) =>
  isOnPodium(kind) ? 0.62 : sides.length * 0.313 + 0.29;

const styles = StyleSheet.create({
  scene: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  title: {
    marginTop: 22,
    paddingHorizontal: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.accentText,
  },
  bit: { position: 'absolute', left: 0, top: 0, borderRadius: 2 },
  picture: { alignSelf: 'center', marginBottom: 12 },
});
