/**
 * How to play dark chess, for the cards one swipes through
 */

import React from 'react';
import { t } from '../i18n';
import { Icon } from '../components/IconButton';
import { Dot, GridStage, Move, MoveScene, Prey } from '../components/MoveScene';
import { SampleDisc } from '../components/PieceDisc';
import { ReachPicture } from '../components/ReachPicture';
import { Actor, Spot, Stage } from '../components/Stage';
import { WinnerPicture } from '../components/WinnerPicture';
import type { FactionColor } from '../core/types';
import type { GameRules, RuleCard } from '../games/types';
import { pieceMove, ruleCard } from './ruleCard';
import { COLORS } from './theme';

const STEP: Move['moves'] = [
  [2, 1],
  [2, 3],
  [1, 2],
  [3, 2],
];
const LINE: Move['moves'] = [...STEP, [2, 0], [2, 4], [0, 2], [4, 2]];
/** Up to the piece it jumps over */
const CANNON = { screen: [3, 2], target: [4, 2] } satisfies Partial<Move>;

type PieceWords = keyof typeof t.darkChess.rules.pieces;
/** How a kind of piece goes; what that is called is read when it is shown */
const move = (kind: PieceWords, how: Omit<Move, 'name' | 'spoken'>): Move =>
  pieceMove(() => t.darkChess.rules.pieces[kind], how);

const THREE_KINGDOMS_MOVES: Move[] = [
  move('King', { glyph: '帥', color: 'green', moves: LINE }),
  move('Rook', { glyph: '俥', color: 'red', moves: LINE }),
  move('Cannon', {
    glyph: '炮',
    color: 'red',
    moves: LINE.filter(([col]) => col < 3),
    ...CANNON,
  }),
  move('Horse', {
    glyph: '馬',
    color: 'black',
    moves: [
      [1, 0],
      [3, 0],
      [0, 1],
      [4, 1],
      [0, 3],
      [4, 3],
      [1, 4],
      [3, 4],
    ],
  }),
  move('Minister', {
    glyph: '象',
    color: 'black',
    moves: [
      [0, 0],
      [4, 0],
      [0, 4],
      [4, 4],
    ],
  }),
  move('Guard', {
    glyph: '仕',
    color: 'red',
    moves: [
      [1, 1],
      [3, 1],
      [1, 3],
      [3, 3],
    ],
  }),
  move('Pawn', { glyph: '兵', color: 'green', moves: STEP }),
];

/** A strip of the board, three places high */
const stripCell = (width: number, height: number) =>
  Math.floor(Math.min(width / 5, height / 3, 64));

/** A piece is turned over, then one takes a step */
const turn = (color: FactionColor): RuleCard =>
  ruleCard(
    () => t.darkChess.rules.turn,
    ({ width, height, isPlaying }) => {
      const cell = stripCell(width, height);
      const size = cell * 0.96;
      const steps: Spot[] = [
        [3, 0],
        [3, 2],
        [4, 1],
        [2, 1],
      ];
      return (
        <GridStage {...{ cell, isPlaying }} columns={5} rows={3} moments={4} still={2}>
          <Actor at={[1, 1]} size={size} turnsAway={1}>
            <SampleDisc type="King" color="black" size={size} />
          </Actor>
          <Actor at={[1, 1]} size={size} turnsUp={1}>
            <SampleDisc type="King" color="red" glyph="俥" size={size} />
          </Actor>
          {steps.map(at => (
            <Dot key={at.join()} at={at} cell={cell} comes={2} />
          ))}
          <Actor
            at={[
              [3, 1],
              [3, 1],
              [3, 1],
              [3, 0],
            ]}
            size={size}
          >
            <SampleDisc type="Pawn" color={color} glyph="兵" size={size} />
          </Actor>
        </GridStage>
      );
    }
  );

const takes: RuleCard = ruleCard(
  () => t.darkChess.rules.three.takes,
  ({ width, height, isPlaying }) => {
    const cell = stripCell(width, height);
    const size = cell * 0.96;
    return (
      <GridStage {...{ cell, isPlaying }} columns={5} rows={3} moments={3} still={0}>
        <Actor at={[1, 0]} size={size}>
          <SampleDisc type="King" color="black" size={size} />
        </Actor>
        <Prey at={[2, 1]} goes={1} cell={cell} glyph="俥" color="red" />
        <Prey at={[3, 1]} goes={2} cell={cell} glyph="馬" color="black" />
        <Actor
          at={[
            [1, 1],
            [2, 1],
            [3, 1],
          ]}
          size={size}
        >
          <SampleDisc type="Pawn" color="green" glyph="兵" size={size} />
        </Actor>
      </GridStage>
    );
  }
);

interface Disc {
  glyph: string;
  color: FactionColor;
}
const drawDisc = (disc: Disc) => {
  const draw = (size: number) => <SampleDisc type="King" {...disc} size={size} />;
  return draw;
};
const wins = (words: () => { line: string }, winner: Disc, others: Disc[]): RuleCard =>
  ruleCard(
    () => ({ line: words().line, spoken: words().line }),
    size => <WinnerPicture {...size} winner={drawDisc(winner)} others={others.map(drawDisc)} />
  );

/** Classic pieces from strongest to weakest, on two rows */
const RANKS = ['帥', '仕', '相', '俥', '傌', '炮', '兵'];
const FIRST_ROW = 4;
const Ranks: RuleCard['Picture'] = ({ width, height, isPlaying }) => {
  const step = width / FIRST_ROW;
  const size = Math.floor(step - 18);
  const spotOf = (i: number): Spot => [
    i < FIRST_ROW ? (i + 0.5) * step : (i - FIRST_ROW + 1) * step,
    height * (i < FIRST_ROW ? 0.28 : 0.72),
  ];
  return (
    <Stage {...{ width, height, isPlaying }} moments={RANKS.length} rest={60} still={0}>
      {RANKS.slice(1).map((glyph, i) => {
        const [x, y] = spotOf(i + 1);
        return (
          <Actor key={glyph} at={[x - step / 2, y]} size={16}>
            <Icon name="next" size={16} color={COLORS.textMuted} />
          </Actor>
        );
      })}
      {RANKS.map((glyph, i) => (
        <Actor key={glyph} at={spotOf(i)} size={size} grows={[i]}>
          <SampleDisc type="King" color="red" glyph={glyph} size={size} />
        </Actor>
      ))}
    </Stage>
  );
};

/** One goes and takes the other; the other way round it comes back */
const PawnAndKing: RuleCard['Picture'] = ({ width, height, isPlaying }) => {
  const size = Math.floor(height * 0.36);
  const [left, right] = [width / 2 - size * 1.25, width / 2 + size * 1.25];
  const [top, bottom] = [height * 0.25, height * 0.75];
  return (
    <Stage {...{ width, height, isPlaying }} moments={4} still={0}>
      <Actor at={[width / 2, top]} size={30} goes={1}>
        <Icon name="next" size={30} color={COLORS.textMuted} />
      </Actor>
      <Actor at={[right, top]} size={size} goes={1}>
        <SampleDisc type="King" color="black" glyph="將" size={size} />
      </Actor>
      <Actor
        at={[
          [left, top],
          [right, top],
        ]}
        size={size}
      >
        <SampleDisc type="Pawn" color="red" glyph="兵" size={size} />
      </Actor>
      <Actor at={[right, bottom]} size={size}>
        <SampleDisc type="Pawn" color="black" glyph="卒" size={size} />
      </Actor>
      <Actor
        at={[
          [left, bottom],
          [left, bottom],
          [width / 2 - size * 0.2, bottom],
          [left, bottom],
        ]}
        size={size}
      >
        <SampleDisc type="King" color="red" glyph="帥" size={size} />
      </Actor>
      <Actor at={[width / 2 + size * 0.55, bottom]} size={34}>
        <Icon name="close" size={34} color={COLORS.capture} />
      </Actor>
    </Stage>
  );
};

const Cannon: RuleCard['Picture'] = ({ height, isPlaying }) => (
  <MoveScene
    cell={Math.floor(height / 5)}
    isPlaying={isPlaying}
    move={{
      name: '',
      glyph: '炮',
      color: 'red',
      moves: STEP.filter(([col]) => col < 3),
      ...CANNON,
      spoken: '',
    }}
  />
);

export const DARK_CHESS_RULES: Record<string, GameRules> = {
  'three-kingdoms': {
    cards: [
      turn('green'),
      ruleCard(
        () => t.darkChess.rules.three.reach,
        size => <ReachPicture moves={THREE_KINGDOMS_MOVES} {...size} />
      ),
      takes,
      wins(() => t.darkChess.rules.three.wins, { glyph: '帥', color: 'green' }, [
        { glyph: '俥', color: 'red' },
        { glyph: '馬', color: 'black' },
      ]),
    ],
    get details() {
      return t.darkChess.rules.three.details;
    },
  },
  classic: {
    cards: [
      turn('red'),
      ruleCard(() => t.darkChess.rules.two.ranks, Ranks),
      ruleCard(() => t.darkChess.rules.two.pawnAndKing, PawnAndKing),
      ruleCard(() => t.darkChess.rules.two.cannon, Cannon),
      wins(() => t.darkChess.rules.two.wins, { glyph: '帥', color: 'red' }, [
        { glyph: '將', color: 'black' },
      ]),
    ],
    get details() {
      return t.darkChess.rules.two.details;
    },
  },
};
