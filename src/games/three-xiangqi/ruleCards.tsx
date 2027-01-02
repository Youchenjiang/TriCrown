/**
 * How to play, for the cards one swipes through
 */

import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { Move, MoveScene } from '../../components/MoveScene';
import { ReachPicture } from '../../components/ReachPicture';
import { Actor, Spot, Stage } from '../../components/Stage';
import { Out, WinnerPicture } from '../../components/WinnerPicture';
import { pieceMove, ruleCard } from '../../ui/ruleCard';
import { COLORS } from '../../ui/theme';
import type { GameRules, RuleCard } from '../types';
import { Disc } from './Disc';
import { CHARIOT, GENERAL, HORSE, QUIET_LIMIT, reachOf, toCell } from './engine';
import { getGeometry, toIndex } from './geometry';
import { placePoints } from './place';

const STEPS: Move['moves'] = [
  [2, 1],
  [2, 3],
  [1, 2],
  [3, 2],
];
const LINES: Move['moves'] = [...STEPS, [2, 0], [2, 4], [0, 2], [4, 2]];
const HORSE_MOVES: Move['moves'] = [
  [1, 0],
  [3, 0],
  [0, 1],
  [0, 3],
  [1, 4],
  [3, 4],
  [4, 1],
  [4, 3],
];

type PieceWords = keyof typeof t.xiangqi.rules.pieces;
/** How a kind of piece goes; what that is called is read when it is shown */
const move = (kind: PieceWords, how: Omit<Move, 'name' | 'spoken'>): Move =>
  pieceMove(() => t.xiangqi.rules.pieces[kind], how);

const MOVES: Move[] = [
  move('general', { glyph: '帥', color: 'red', moves: STEPS }),
  move('guard', {
    glyph: '仕',
    color: 'red',
    moves: [
      [1, 1],
      [3, 1],
      [1, 3],
      [3, 3],
    ],
  }),
  move('elephant', {
    glyph: '相',
    color: 'red',
    moves: [
      [0, 0],
      [4, 0],
      [0, 4],
      [4, 4],
    ],
  }),
  move('chariot', { glyph: '俥', color: 'red', moves: LINES }),
  move('horse', { glyph: '傌', color: 'red', moves: HORSE_MOVES }),
  move('cannon', {
    glyph: '炮',
    color: 'red',
    moves: LINES.filter(([file]) => file < 3),
    screen: [3, 2],
    between: { glyph: '卒', color: 'black' },
    target: [4, 2],
  }),
  move('soldier', { glyph: '兵', color: 'red', moves: [[2, 1]] }),
];

const reach = ruleCard(
  () => t.xiangqi.rules.reach,
  size => <ReachPicture moves={MOVES} {...size} />
);

const blocked = ruleCard(
  () => t.xiangqi.rules.blocked,
  ({ height, isPlaying }) => (
    <MoveScene
      cell={Math.floor(height / 5)}
      isPlaying={isPlaying}
      move={{
        name: '',
        glyph: '傌',
        color: 'red',
        moves: HORSE_MOVES.filter(([file]) => file < 4),
        screen: [3, 2],
        between: { glyph: '卒', color: 'black' },
        blocked: HORSE_MOVES.filter(([file]) => file === 4),
        tries: [2.35, 2],
        spoken: '',
      }}
    />
  )
);

/** A chariot on the middle file, which runs on into both rivals' boards */
const middleFile = ruleCard(
  () => t.xiangqi.rules.middleFile,
  ({ width, height, isPlaying }) => {
    const placing = placePoints(3, 0, width, height);
    const from = toIndex(0, 2, 4);
    const board = new Array<number>(placing.spots.length).fill(0);
    board[from] = toCell(0, 0, CHARIOT);
    const file = reachOf(getGeometry(3), board, from).filter(to => to % 9 === 4);
    const piece = placing.spacing * 1.7;
    const dot = placing.spacing * 0.6;
    const spotOf = (index: number): Spot => [placing.spots[index].x, placing.spots[index].y];
    const start = spotOf(from);
    /** From the river outwards, on one side of the start */
    const branch = (side: number) =>
      file
        .map(spotOf)
        .filter(([x]) => (x - start[0]) * side > 1)
        .sort((a, b) => Math.abs(a[0] - start[0]) - Math.abs(b[0] - start[0]));
    const bank = file
      .map(spotOf)
      .filter(([x, y]) => Math.abs(x - start[0]) <= 1 && y < start[1])
      .sort((a, b) => a[1] - b[1])[0];
    const [right, left] = [branch(1), branch(-1)];
    const visit = (side: Spot[]) => [side[0], side[side.length - 1]];
    const path = [start, bank, ...visit(right), right[0], bank, ...visit(left)];
    return (
      <View style={[styles.board, { width: placing.width, height: placing.height }]}>
        <Image source={placing.layout.lines} resizeMode="stretch" style={styles.lines} />
        <Stage
          width={placing.width}
          height={placing.height}
          moments={path.length}
          rest={120}
          still={0}
          isPlaying={isPlaying}
        >
          {file.map(to => (
            <Actor key={to} at={spotOf(to)} size={dot}>
              <View style={[styles.dot, { width: dot, height: dot, borderRadius: dot / 2 }]} />
            </Actor>
          ))}
          <Actor at={path} size={piece}>
            <Disc cell={board[from]} size={piece} />
          </Actor>
        </Stage>
      </View>
    );
  }
);

/** Two pieces turn over and are the winner's from then on */
const inherit = ruleCard(
  () => t.xiangqi.rules.inherit,
  ({ width, height, isPlaying }) => {
    const size = Math.floor(height * 0.36);
    const middle = width / 2;
    return (
      <Stage {...{ width, height, isPlaying }} moments={4} still={2}>
        <Out at={[middle, height * 0.24]} size={size} by={1}>
          <Disc cell={toCell(1, 1, GENERAL)} size={size} />
        </Out>
        {[CHARIOT, HORSE].map((kind, i) => {
          const at: Spot = [middle + (i - 0.5) * size * 1.35, height * 0.74];
          return (
            <React.Fragment key={kind}>
              <Actor at={at} size={size} turnsAway={i + 2}>
                <Disc cell={toCell(1, 1, kind)} size={size} />
              </Actor>
              <Actor at={at} size={size} turnsUp={i + 2}>
                <Disc cell={toCell(0, 1, kind)} size={size} />
              </Actor>
            </React.Fragment>
          );
        })}
      </Stage>
    );
  }
);

const drawGeneral = (side: number) => {
  const draw = (size: number) => <Disc cell={toCell(side, side, GENERAL)} size={size} />;
  return draw;
};
const wins = ({ line }: { line: string }, others: number[]): RuleCard => ({
  line,
  spoken: line,
  Picture: size => (
    <WinnerPicture {...size} winner={drawGeneral(0)} others={others.map(drawGeneral)} />
  ),
});

export const rules = (playerCount: number): GameRules => {
  const words = t.xiangqi.rules;
  const isForThree = playerCount === 3;
  return {
    cards: isForThree
      ? [reach, blocked, middleFile, inherit, wins(words.lastOneWins, [1, 2])]
      : [reach, blocked, wins(words.checkmateWins, [1])],
    details: [
      ...words.places,
      ...(isForThree ? words.forThree : words.forTwo),
      ...words.limits(QUIET_LIMIT),
    ],
  };
};

const styles = StyleSheet.create({
  board: { borderRadius: 6, overflow: 'hidden', backgroundColor: COLORS.board },
  lines: { position: 'absolute', width: '100%', height: '100%' },
  dot: { backgroundColor: COLORS.move },
});
