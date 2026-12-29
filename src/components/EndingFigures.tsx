/**
 * EndingFigures - The three pieces of the title act out how a game ended. One clock runs through
 * everything; at its end they stand as the result shows them.
 */

import React from 'react';
import { Animated, Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import type { AnyLevel } from '../games/types';
import type { FactionColor } from '../core/types';
import type { Ending, EndingKind, EndingSide } from '../ui/endings';
import { COLORS } from '../ui/theme';

/** The moment the winner lands, and the moment the crown does */
export const LAND_MS = 620;
export const CROWN_MS = 1060;
export const END_MS = 3000;

type Mood = 'happy' | 'smile' | 'sad' | 'flat';
const FACES: Record<FactionColor, Record<Mood, ImageSourcePropType>> = {
  red: {
    happy: require('../../assets/endings/red-happy.png'),
    smile: require('../../assets/endings/red-smile.png'),
    sad: require('../../assets/endings/red-sad.png'),
    flat: require('../../assets/endings/red-flat.png'),
  },
  green: {
    happy: require('../../assets/endings/green-happy.png'),
    smile: require('../../assets/endings/green-smile.png'),
    sad: require('../../assets/endings/green-sad.png'),
    flat: require('../../assets/endings/green-flat.png'),
  },
  black: {
    happy: require('../../assets/endings/black-happy.png'),
    smile: require('../../assets/endings/black-smile.png'),
    sad: require('../../assets/endings/black-sad.png'),
    flat: require('../../assets/endings/black-flat.png'),
  },
};
const CROWN = require('../../assets/endings/crown.png');
/** On the head of a computer, as in the pictures of the levels. Sizes are parts of its width. */
const BOTS = {
  easy: { source: require('../../assets/endings/bot-easy.png'), width: 0.26, height: 0.173 },
  normal: { source: require('../../assets/endings/bot-normal.png'), width: 0.15, height: 0.225 },
  hard: { source: require('../../assets/endings/bot-hard.png'), width: 0.92, height: 0.2 },
  master: { source: require('../../assets/endings/bot-master.png'), width: 0.3, height: 0.194 },
};
const TEAR = require('../../assets/endings/tear.png');

/** Heights as a part of the width of a piece */
const FACE = 0.325;
const CROWN_WIDTH = 0.42;
const CROWN_HEIGHT = CROWN_WIDTH * 0.69;
/** Pieces in a row are smaller, so that three fit */
const IN_ROW = 0.66;
const PODIUM = 0.3;
/** All of it: three pieces, a crown and the way it bounces */
export const FIGURES_HEIGHT = 1.42;

export type Point = [ms: number, value: number];

/** Through these values at these moments */
export const along = (time: Animated.Value, points: Point[]) =>
  time.interpolate({
    inputRange: points.map(([ms]) => ms),
    outputRange: points.map(([, value]) => value),
    extrapolate: 'clamp',
  });

/** Up and down again, once at each of these moments */
const hops = (at: number[], ms: number, height: number): Point[] =>
  at.flatMap(from =>
    [0, 0.25, 0.5, 0.75, 1].map(
      (part): Point => [from + part * ms, -height * 4 * part * (1 - part)]
    )
  );
/** Back and forth, ending where it began */
const sway = (from: number, ms: number, values: number[]): Point[] => [
  [from, 0],
  ...values.map((value, i): Point => [from + ms * (i + 1), value]),
  [from + ms * (values.length + 1), 0],
];
/** Pressed flat for a moment by whoever lands on top */
const SQUASH: Point[] = [
  [LAND_MS - 20, 1],
  [LAND_MS + 50, 0.74],
  [LAND_MS + 160, 1.08],
  [LAND_MS + 260, 1],
];

interface FigureProps {
  time: Animated.Value;
  side: EndingSide;
  size: number;
  /** Middle, and distance from the ground, in dp */
  x: number;
  y: number;
  /** Before and after the winner has landed */
  moods: [Mood, Mood];
  /** Moves, in parts of its size; degrees for the turns */
  up?: Point[];
  turns?: Point[];
  isSquashed?: boolean;
  looksLeft?: boolean;
  weeps?: boolean;
  hasCrown?: boolean;
}

const Figure: React.FC<FigureProps> = ({
  time,
  side,
  size,
  x,
  y,
  moods,
  up,
  turns,
  isSquashed = false,
  looksLeft = false,
  weeps = false,
  hasCrown = false,
}) => {
  const height = size * FACE;
  const changes = hasCrown ? CROWN_MS : LAND_MS;
  const whole = { width: size, height };
  return (
    <Animated.View
      style={[
        styles.figure,
        { left: x - size / 2, bottom: y, ...whole },
        {
          transform: [
            { translateY: up ? Animated.multiply(along(time, up), size) : 0 },
            {
              rotate: turns
                ? time.interpolate({
                    inputRange: turns.map(([ms]) => ms),
                    outputRange: turns.map(([, value]) => `${value}deg`),
                    extrapolate: 'clamp',
                  })
                : '0deg',
            },
            { scaleY: isSquashed ? along(time, SQUASH) : 1 },
          ],
        },
      ]}
    >
      {side.level && (
        <Image
          source={BOTS[side.level].source}
          fadeDuration={0}
          style={[styles.on, onHead(side.level, size)]}
        />
      )}
      {moods.map((mood, i) => (
        <Animated.View
          key={i}
          style={[
            styles.on,
            whole,
            {
              opacity: along(time, [
                [changes, 1 - i],
                [changes + 1, i],
              ]),
            },
          ]}
        >
          <Image
            source={FACES[side.color][mood]}
            fadeDuration={0}
            style={[whole, looksLeft && styles.mirrored]}
          />
        </Animated.View>
      ))}
      {weeps &&
        [0, 1].map(i => {
          const from = CROWN_MS + 250 + i * 620;
          return (
            <Animated.Image
              key={i}
              source={TEAR}
              fadeDuration={0}
              style={[
                styles.on,
                { width: size * 0.055, height: size * 0.077 },
                { left: size * (i === 0 ? 0.27 : 0.67), top: height * 0.62 },
                {
                  opacity: along(time, [
                    [from, 0],
                    [from + 60, 1],
                    [from + 520, 1],
                    [from + 640, 0],
                  ]),
                  transform: [
                    {
                      translateY: along(time, [
                        [from, 0],
                        [from + 200, size * 0.04],
                        [from + 640, size * 0.36],
                      ]),
                    },
                  ],
                },
              ]}
            />
          );
        })}
      {hasCrown && (
        <Animated.Image
          source={CROWN}
          fadeDuration={0}
          style={[
            styles.on,
            crown(size),
            { left: (size * (1 - CROWN_WIDTH)) / 2, bottom: height * 0.9 },
            {
              opacity: along(time, [
                [LAND_MS, 0],
                [LAND_MS + 60, 1],
              ]),
              transform: [
                {
                  translateY: Animated.multiply(
                    along(time, [
                      [LAND_MS, -2.2],
                      [LAND_MS + 220, -1.65],
                      [CROWN_MS, 0],
                      ...hops([CROWN_MS + 1], 260, 0.12),
                    ]),
                    size
                  ),
                },
                { rotate: '-5deg' },
              ],
            },
          ]}
        />
      )}
    </Animated.View>
  );
};

const crown = (size: number) => ({ width: size * CROWN_WIDTH, height: size * CROWN_HEIGHT });
const onHead = (level: AnyLevel, size: number) => {
  const { width, height } = BOTS[level];
  return {
    width: size * width,
    height: size * height,
    // Beside the crown, or one horn on each side of it
    left: size * (level === 'hard' ? (1 - width) / 2 : 0.17 - width / 2),
    bottom: size * FACE * (level === 'hard' ? 0.8 : 0.94),
  };
};

interface EndingFiguresProps {
  ending: Ending;
  time: Animated.Value;
  /** Width of one piece of the tower, in dp */
  size: number;
  /** All the room there is; they stand in the middle of it */
  width: number;
}

/** Whoever won drops onto the others, as in the title */
const Tower: React.FC<EndingFiguresProps> = ({ ending: { kind, sides }, time, size, width }) => {
  const winner = sides.find(side => side.isWinner)!;
  // A computer sits on the people it beat
  const others = sides
    .filter(side => !side.isWinner)
    .sort((a, b) => Number(b.isHere) - Number(a.isHere));
  const step = size * (FACE - 0.012);
  const isParty = kind === 'friend';
  const isLost = kind === 'computer';
  const x = width / 2;
  return (
    <>
      {others.map((side, i) => (
        <Figure
          key={side.color}
          {...{ time, side, size }}
          x={x + (i === 0 ? 0 : size * 0.03)}
          y={i * step}
          moods={isParty ? ['smile', 'happy'] : ['flat', isLost && !side.isHere ? 'flat' : 'sad']}
          isSquashed
          weeps={isLost && side.isHere}
          turns={sway(LAND_MS, 90, i === 0 ? [-3, 2] : [3, -3, 2])}
          up={isParty ? hops([1400 + i * 110, 2060 + i * 110], 420, 0.13 + i * 0.13) : undefined}
        />
      ))}
      <Figure
        {...{ time, size, x }}
        side={winner}
        y={others.length * step}
        moods={['smile', isLost ? 'smile' : 'happy']}
        hasCrown
        up={[
          [0, -3],
          [LAND_MS * 0.4, -2.5],
          [LAND_MS, 0],
          ...hops([LAND_MS + 1], 240, 0.12),
          ...(isLost ? [] : hops([1400, 1860, 2320], 420, isParty ? 0.4 : 0.26)),
        ]}
        turns={
          isLost
            ? // Stiff, from one side to the other
              [
                [1400, 0],
                [1430, -5],
                [1700, -5],
                [1730, 5],
                [2000, 5],
                [2030, -5],
                [2300, -5],
                [2330, 0],
              ]
            : sway(1400, 230, [-5, 0, 5, 0, -5])
        }
      />
    </>
  );
};

/** Side by side: the others bow to somebody who won on another phone, or in a watched game */
const Podium: React.FC<EndingFiguresProps> = ({ ending: { sides }, time, size, width }) => {
  const winner = sides.find(side => side.isWinner)!;
  const others = sides.filter(side => !side.isWinner);
  const small = size * IN_ROW;
  const middle = width / 2;
  return (
    <>
      <View
        style={[
          styles.podium,
          { left: middle - small / 2, width: small, height: small * PODIUM },
          { borderRadius: small * 0.06 },
        ]}
      />
      {others.map((side, i) => {
        const way = i === 0 ? 1 : -1;
        return (
          <Figure
            key={side.color}
            {...{ time, side }}
            size={small}
            x={middle - way * small * 1.05}
            y={0}
            moods={['flat', 'smile']}
            looksLeft={way < 0}
            turns={[
              [1350, 0],
              [1600, way * 15],
              [1800, way * 15],
              [2000, 0],
              [2150, 0],
              [2400, way * 15],
              [2600, way * 15],
              [2800, 0],
            ]}
          />
        );
      })}
      <Figure
        time={time}
        side={winner}
        size={small}
        x={middle}
        y={small * PODIUM}
        moods={['smile', 'happy']}
        hasCrown
        up={[
          [0, -4],
          [LAND_MS * 0.4, -3.4],
          [LAND_MS, 0],
          ...hops([LAND_MS + 1], 240, 0.12),
          ...hops([1450, 2250], 420, 0.24),
        ]}
      />
    </>
  );
};

/** Nobody gets the crown: it comes down between them, and is gone again */
const Row: React.FC<EndingFiguresProps> = ({ ending: { sides }, time, size, width }) => {
  const small = size * (sides.length === 2 ? 0.9 : IN_ROW);
  const middle = width / 2;
  const top = small * FACE;
  return (
    <>
      {sides.map((side, i) => {
        const place = i - (sides.length - 1) / 2;
        return (
          <Figure
            key={side.color}
            {...{ time, side }}
            size={small}
            x={middle + place * small * 1.05}
            y={0}
            moods={['smile', 'flat']}
            looksLeft={place > 0}
            up={hops([LAND_MS, 1900 + i * 130], 380, 0.14)}
            turns={sway(1300, 200, [place * -9, place * -9])}
          />
        );
      })}
      <Animated.Image
        source={CROWN}
        fadeDuration={0}
        style={[
          styles.on,
          crown(size),
          { left: middle - (size * CROWN_WIDTH) / 2, bottom: top },
          {
            opacity: along(time, [
              [0, 1],
              [1900, 1],
              [2150, 0],
            ]),
            transform: [
              {
                translateX: along(time, [
                  [1300, 0],
                  [2200, width * 0.62],
                ]),
              },
              {
                translateY: Animated.multiply(
                  along(time, [
                    [0, -3],
                    [LAND_MS * 0.4, -2.5],
                    [LAND_MS, 0],
                    ...hops([LAND_MS + 1], 678, 0.5),
                    ...hops([1300], 620, 0.72),
                    [2200, 0.9],
                  ]),
                  size
                ),
              },
              {
                rotate: time.interpolate({
                  inputRange: [LAND_MS, 1300, 2200],
                  outputRange: ['0deg', '-14deg', '250deg'],
                  extrapolate: 'clamp',
                }),
              },
            ],
          },
        ]}
      />
    </>
  );
};

/** Whether they stand beside each other: nobody at this phone won or lost against a computer */
export const isOnPodium = (kind: EndingKind): boolean => kind === 'rival' || kind === 'watched';

export const EndingFigures: React.FC<EndingFiguresProps> = props => {
  const { kind } = props.ending;
  const Figures = kind === 'draw' ? Row : isOnPodium(kind) ? Podium : Tower;
  return <Figures {...props} />;
};

const styles = StyleSheet.create({
  figure: { position: 'absolute' },
  on: { position: 'absolute' },
  mirrored: { transform: [{ scaleX: -1 }] },
  podium: {
    position: 'absolute',
    bottom: 0,
    borderWidth: 2,
    borderColor: COLORS.boardLine,
    backgroundColor: COLORS.board,
  },
});
