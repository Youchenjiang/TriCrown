/**
 * The master plays on a board of its own, so that has to agree with the rules; and it has to be
 * worth its name
 */

import type { AnyLevel, ThinkingOptions } from '../../../src/games/types';
import game from '../../../src/games/three-xiangqi';
import {
  CHARIOT,
  EMPTY,
  GENERAL,
  HORSE,
  SOLDIER,
  XiangqiState,
  engine,
  fingerprint,
  nextSide,
  toCell,
} from '../../../src/games/three-xiangqi/engine';
import { Field } from '../../../src/games/three-xiangqi/field';
import { toIndex as at } from '../../../src/games/three-xiangqi/geometry';
import { thinkAsMaster } from '../../../src/games/three-xiangqi/master';
import { createRandom } from '../checkGame';

const FREE = { isPastDeadline: () => false, recent: [] };
/** Time is up after it was asked for so often: the same on every computer */
const asksUntil = (times: number) => {
  let asked = 0;
  return () => ++asked > times;
};

function place(sides: number, pieces: number[][], turn = 0): XiangqiState {
  const board = new Array<number>(sides * 45).fill(EMPTY);
  pieces.forEach(([owner, kind, side, row, file]) => {
    board[at(side, row, file)] = toCell(owner, owner, kind);
  });
  return { ...engine.start(sides, Math.random), board, turn, seen: [fingerprint(board, turn)] };
}

/** Positions from random games, some with a side knocked out */
function samples(sides: number, seeds: number): XiangqiState[] {
  const found: XiangqiState[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const random = createRandom(seed);
    let state = engine.start(sides, random);
    for (let turn = 0; !state.result; turn++) {
      if (turn % 23 === 0) found.push(state);
      const actions = engine.legalActions(state, state.turn);
      state = engine.apply(state, state.turn, actions[Math.floor(random() * actions.length)]);
    }
  }
  return found;
}

describe.each([[2], [3]])('its board with %i sides', sides => {
  it('should know the same moves as the rules, and who is in check after them', () => {
    samples(sides, 3).forEach(state => {
      const { turn: side } = state;
      const field = new Field(state.board, state.out, side);
      const moves: number[] = [];
      const captures = field.list(side, true, moves, 0);
      const count = field.list(side, false, moves, captures);
      expect(moves).toHaveLength(count);
      moves.forEach((move, i) => expect(state.board[move & 255] !== EMPTY).toBe(i < captures));

      const others = state.out.flatMap((isOut, other) => (isOut || other === side ? [] : [other]));
      const wereChecked = others.map(other => field.checkerOf(other) >= 0);
      const wasChecked = field.checkerOf(side) >= 0;
      const legal = moves.filter(move => {
        field.play(move);
        const isChecked = field.checkerOf(side) >= 0;
        if (!wasChecked) expect(field.isNewlyChecked(side)).toBe(isChecked);
        others.forEach((other, i) => {
          if (wereChecked[i]) return;
          expect(field.isNewlyChecked(other)).toBe(field.checkerOf(other) >= 0);
        });
        field.undo();
        return !isChecked;
      });
      const listed = engine.legalActions({ ...state, seen: [] }, side);
      expect(legal.sort((a, b) => a - b)).toEqual(
        listed.map(({ from, to }) => from * 256 + to).sort((a, b) => a - b)
      );
      expect(field.board).toEqual(state.board);
    });
  });

  it('should judge a position the same however it came about', () => {
    const random = createRandom(5);
    samples(sides, 3).forEach(state => {
      const field = new Field(state.board, state.out, state.turn, true);
      const before = field.judge(true);
      for (let ply = 0, side = state.turn; ply < 6; ply++, side = nextSide(state, side)) {
        const moves: number[] = [];
        const count = field.list(side, false, moves, field.list(side, true, moves, 0));
        if (count > 0) field.play(moves[Math.floor(random() * count)]);
      }
      const { board, out, me, keyA, keyB, ply } = field;
      const judged = field.judge(true);
      const fresh = new Field(board, out, me, true);
      expect([fresh.judge(true), fresh.keyA, fresh.keyB]).toEqual([judged, keyA, keyB]);
      const again = new Field(state.board, state.out, me, true);
      for (let i = 0; i < ply; i++) field.undo();
      expect([field.board, again.judge(true)]).toEqual([state.board, before]);
    });
  });
});

describe('what the master sees', () => {
  const random = createRandom(3);
  const mate = [
    [0, GENERAL, 0, 0, 4],
    [0, SOLDIER, 0, 3, 4],
    [1, GENERAL, 1, 0, 3],
    [0, CHARIOT, 1, 1, 8],
    [0, CHARIOT, 0, 4, 8],
  ];

  it('should mate in one, also with a rival looking on', () => {
    const duel = place(2, mate);
    const last = game.chooseAction(duel, 0, 'master', { random, ...FREE });
    expect(engine.apply(duel, 0, last).result?.winner).toBe(0);
    const third = [
      [2, GENERAL, 2, 0, 4],
      [2, SOLDIER, 2, 3, 4],
      [2, CHARIOT, 2, 0, 0],
    ];
    const three = place(3, [...mate, ...third]);
    const { action } = thinkAsMaster(three, 0, { random, ...FREE });
    expect(engine.apply(three, 0, action).fallen).toEqual([{ side: 1, heir: 0 }]);
  });

  it('should get out of a mate that is one move away', () => {
    const state = place(2, [...mate, [1, CHARIOT, 1, 3, 1]], 1);
    const { action } = thinkAsMaster(state, 1, { random, ...FREE });
    const after = engine.apply(state, 1, action);
    engine
      .legalActions(after, 0)
      .forEach(next => expect(engine.apply(after, 0, next).result).toBeNull());
  });

  it('should take what is free and leave what is guarded, even without any time', () => {
    const base = [
      [0, GENERAL, 0, 0, 3],
      [1, GENERAL, 1, 0, 3],
      [2, GENERAL, 2, 0, 3],
      [0, CHARIOT, 0, 4, 0],
      [2, HORSE, 2, 2, 8],
    ];
    const capture = { from: at(0, 4, 0), to: at(2, 2, 8) };
    const hurried = { random, isPastDeadline: () => true };
    const free = place(3, base);
    expect(thinkAsMaster(free, 0, hurried).action).toEqual(capture);
    const guarded = place(3, [...base, [2, CHARIOT, 2, 2, 0]]);
    expect(thinkAsMaster(guarded, 0, hurried).action).not.toEqual(capture);
  });

  it('should stop soon after time is up', () => {
    const state = engine.start(3, random);
    const isPastDeadline = asksUntil(20);
    expect(thinkAsMaster(state, 0, { random, isPastDeadline }).nodes).toBeLessThan(4000);
    const start = engine.start(2, random);
    const { nodes } = thinkAsMaster(start, 0, { random, isPastDeadline: asksUntil(20) });
    expect(nodes).toBeLessThan(2600);
  });

  it('should not bring a position back when it is ahead', () => {
    const state = engine.start(2, random);
    const { action } = thinkAsMaster(state, 0, { random: () => 0, isPastDeadline: asksUntil(60) });
    const board = [...state.board];
    board[action.to] = board[action.from];
    board[action.from] = EMPTY;
    const seen = [...state.seen, fingerprint(board, nextSide(state, 0))];
    const options = { random: () => 0, isPastDeadline: asksUntil(60) };
    expect(thinkAsMaster({ ...state, seen }, 0, options).action).not.toEqual(action);
  });
});

describe('how strong it is', () => {
  /** Both get the same time, which here is how often they may ask for it */
  function winnerOf(levels: AnyLevel[], seed: number, times: number): number | null {
    const random = createRandom(seed);
    let state = engine.start(levels.length, random);
    const past: XiangqiState[] = [];
    for (let turn = 0; !state.result; turn++) {
      const player = state.turn;
      const options: ThinkingOptions = {
        random,
        isPastDeadline: asksUntil(times),
        recent: past.slice(-12),
      };
      // A few careless moves first, so that no two games are the same
      const level = turn < levels.length * 2 ? 'easy' : levels[player];
      const action = game.chooseAction(state, player, level, options);
      past.push(state);
      state = engine.apply(state, player, action);
    }
    return state.result.winner;
  }

  it('should beat the hard computer more often than not, one against one', () => {
    const wins = [1, 2, 3, 4, 5, 6].filter(seed => {
      const seats: AnyLevel[] = seed % 2 ? ['master', 'hard'] : ['hard', 'master'];
      return winnerOf(seats, seed, 60) === seats.indexOf('master');
    });
    expect(wins.length).toBeGreaterThan(3);
  });

  it('should win more than its share against two hard ones', () => {
    const wins = [1, 2, 3, 4, 5, 6].filter(seed => {
      const seats: AnyLevel[] = ['hard', 'hard', 'hard'];
      seats[seed % 3] = 'master';
      return winnerOf(seats, seed, 100) === seed % 3;
    });
    expect(wins.length).toBeGreaterThan(2);
  });
});
