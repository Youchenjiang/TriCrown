/**
 * The master of dark chess: knows the rules, knows no more than anybody can see, and looks ahead
 */

import { createInitialMatch } from '../../../src/core/BoardGenerator';
import { executeAction, getLegalMoves } from '../../../src/core/GameEngine';
import { GAME_MODES } from '../../../src/core/GameModes';
import type { Action, Board, GameMode, Match, Piece, PieceType } from '../../../src/core/types';
import { chooseMasterAction } from '../../../src/games/dark-chess/master';
import { mindFor } from '../../../src/games/dark-chess/mind';
import {
  FIRST,
  Table,
  copyOf,
  eachMove,
  playFlip,
  playMove,
  readTable,
} from '../../../src/games/dark-chess/table';
import { createRandom } from '../checkGame';

const { threeKingdoms, classic } = GAME_MODES;
const MODES = [threeKingdoms, classic];

const realRandom = Math.random;
afterEach(() => {
  Math.random = realRandom;
});

const listActions = (match: Match): Action[] => {
  const { captures, moves, flips } = getLegalMoves(match);
  return [
    ...captures.map(move => ({ type: 'capture' as const, ...move })),
    ...moves.map(move => ({ type: 'move' as const, ...move })),
    ...flips.map(pieceIndex => ({ type: 'flip' as const, pieceIndex })),
  ];
};

/** A match after so many turns of chance, captures first */
function playedMatch(mode: GameMode, seed: number, turns: number): Match {
  const random = createRandom(seed);
  Math.random = random;
  let match = createInitialMatch(mode);
  for (let turn = 0; turn < turns; turn++) {
    const actions = listActions(match);
    const captures = getLegalMoves(match).captures.length;
    const pick = Math.floor(random() * (captures > 0 ? captures : actions.length));
    const next = executeAction(match, actions[pick]);
    if (next.status === 'ended') break;
    match = next;
  }
  return match;
}

/** The same match with what lies face down exchanged */
function dealAgain(match: Match, seed: number): Match {
  const random = createRandom(seed);
  const hidden = match.board.filter((p): p is Piece => p !== null && !p.isRevealed);
  for (let i = hidden.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [hidden[i], hidden[j]] = [hidden[j], hidden[i]];
  }
  return { ...match, board: match.board.map(p => (p && !p.isRevealed ? hidden.pop()! : p)) };
}

let nextId = 0;
const piece = (type: PieceType, factionId: string, isRevealed = true): Piece => ({
  id: `p${nextId++}`,
  type,
  factionId,
  isRevealed,
  isDead: false,
});

function position(mode: GameMode, pieces: Record<number, Piece>, extra: Partial<Match> = {}) {
  const board: Board = new Array(mode.boardSize).fill(null);
  Object.entries(pieces).forEach(([index, p]) => (board[Number(index)] = p));
  return {
    ...createInitialMatch(mode),
    status: 'in-progress' as const,
    playerFactionMap:
      mode.id === 'classic' ? { 0: 'red', 1: 'black' } : { 0: 'team-a', 1: 'team-b', 2: 'team-c' },
    board,
    ...extra,
  } as Match;
}

const choose = (match: Match, options: Parameters<typeof chooseMasterAction>[1] = {}) =>
  chooseMasterAction(match, { random: createRandom(5), ...options });

/** What of a table can be compared */
const numbersOf = ({ cells, pool, left, taken, isIn, count, isOver }: Table) => ({
  ...{ left, taken, isIn, count, isOver },
  cells: [...cells],
  pool: [...pool],
});

describe.each(MODES)('In $name', mode => {
  it('should know the rules as the game has them', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const random = createRandom(seed);
      let match = playedMatch(mode, seed, mode.playerCount * 4);
      while (match.status === 'in-progress') {
        const { table, sides } = readTable(match);
        const legal = getLegalMoves(match);
        const known: string[] = [];
        table.cells.forEach((cell, from) => {
          if (cell < FIRST || table.rules.sideOf[cell - FIRST] !== table.turn) return;
          eachMove(table, from, to => void known.push(`${from}-${to}`));
        });
        const allowed = [...legal.moves, ...legal.captures];
        expect(known.sort()).toEqual(allowed.map(m => `${m.fromIndex}-${m.toIndex}`).sort());

        const actions = listActions(match);
        const action = actions[Math.floor(random() * actions.length)];
        const next = executeAction(match, action);
        const after = copyOf(table);
        if (action.type === 'flip') {
          const shown = readTable(next).table.cells[action.pieceIndex] - FIRST;
          playFlip(after, action.pieceIndex, shown);
        } else {
          playMove(after, action.fromIndex, action.toIndex);
        }
        expect(after.isOver).toBe(next.status === 'ended');
        if (next.status === 'ended') {
          expect(after.winner).toBe(next.winner === null ? -1 : sides.indexOf(next.winner));
        } else {
          expect(numbersOf(after)).toEqual(numbersOf(readTable(next).table));
          expect(after.turn).toBe(readTable(next).table.turn);
        }
        match = next;
      }
    }
  });

  it('should do the same whatever lies face down', () => {
    let hidden = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const match = playedMatch(mode, seed, 6 + seed * 5);
      const other = dealAgain(match, seed + 100);
      hidden += match.board.filter((p, i) => p && p.id !== other.board[i]!.id).length;
      expect(choose(other)).toEqual(choose(match));
    }
    expect(hidden).toBeGreaterThan(50);
  });

  it('should only do what is allowed, and tell chances that add up', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const match = playedMatch(mode, seed, seed * 12);
      expect(listActions(match)).toContainEqual(choose(match));
      const { table } = readTable(match);
      if (Object.values(match.playerFactionMap).includes(null)) continue;
      const chances = mindFor(table.rules).foresee(table);
      expect(chances).toHaveLength(mode.playerCount + 1);
      expect(chances.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    }
  });

  it('should answer at once when there is no time left', () => {
    const match = playedMatch(mode, 3, 40);
    let asked = 0;
    const action = choose(match, { isPastDeadline: () => ++asked > 0 });
    expect(asked).toBe(1);
    expect(listActions(match)).toContainEqual(action);
  });

  it('should turn over a piece as long as nobody has a side', () => {
    expect(choose(createInitialMatch(mode)).type).toBe('flip');
  });
});

describe('What the master sees coming', () => {
  it('should take the last piece of its only rival', () => {
    const match = position(classic, { 0: piece('Rook', 'red'), 1: piece('Horse', 'black') });
    expect(choose(match)).toEqual({ type: 'capture', fromIndex: 0, toIndex: 1 });
  });

  it('should not leave a piece where it is taken for nothing', () => {
    // The red rook can step next to the king or away from it
    const match = position(classic, {
      9: piece('Rook', 'red'),
      13: piece('King', 'black'),
      31: piece('Guard', 'red'),
    });
    const action = choose(match);
    if (action.type !== 'move') throw new Error('It should walk away');
    const { row, col } = { row: Math.floor(action.toIndex / 4), col: action.toIndex % 4 };
    expect(Math.abs(row - 3) + Math.abs(col - 1)).toBeGreaterThan(action.fromIndex === 9 ? 1 : 0);
    expect(action.fromIndex).toBe(9);
  });

  it('should take when the count is about to end and it is behind', () => {
    const match = position(
      threeKingdoms,
      {
        0: piece('King', 'team-a'),
        4: piece('Horse', 'team-b'),
        20: piece('Rook', 'team-b'),
        44: piece('Cannon', 'team-c'),
        42: piece('Horse', 'team-c'),
      },
      { movesWithoutCapture: 1 }
    );
    expect(choose(match).type).toBe('capture');
  });

  it('should know that a side with more pieces and captures is ahead', () => {
    const taken = Array.from({ length: 6 }, () => piece('Pawn', 'team-a'));
    const { table } = readTable(
      position(
        threeKingdoms,
        {
          0: piece('King', 'team-a'),
          20: piece('Rook', 'team-b'),
          23: piece('Horse', 'team-b'),
          30: piece('Cannon', 'team-b'),
          44: piece('Guard', 'team-c'),
        },
        {
          capturedByFaction: { 'team-a': [], 'team-b': taken, 'team-c': [] },
          movesWithoutCapture: 20,
        }
      )
    );
    const [green, red, black] = mindFor(table.rules).foresee(table);
    expect(red).toBeGreaterThan(0.6);
    expect(green + black).toBeLessThan(0.4);
  });
});

describe('Together and with open eyes', () => {
  it('should hurt the person more when two computers play together', () => {
    // It can take a piece of either rival, and nobody can take back
    const match = position(threeKingdoms, {
      0: piece('King', 'team-a'),
      4: piece('Guard', 'team-b'),
      40: piece('Guard', 'team-c'),
      24: piece('Guard', 'team-b'),
      22: piece('Guard', 'team-c'),
    });
    const always = () => 0.1;
    for (const [targetFactionId, toIndex] of [
      ['team-b', 4],
      ['team-c', 40],
    ] as const) {
      const action = choose(match, { targetFactionId, random: always });
      expect(action).toEqual({ type: 'capture', fromIndex: 0, toIndex });
    }
  });

  it('should only know what lies face down where it is allowed to peek', () => {
    // Next to the black guard lies the red king, and far away a red pawn: turning over the king
    // wins the guard, and only somebody who peeks can tell which one it is
    const pieces = {
      0: piece('Guard', 'black'),
      1: piece('King', 'red', false),
      31: piece('Pawn', 'red', false),
      28: piece('Pawn', 'red'),
    };
    const match = position(classic, pieces);
    const swapped = position(classic, { ...pieces, 1: pieces[31], 31: pieces[1] });
    expect(choose(match)).toEqual(choose(swapped));
    const peeked = [match, swapped].map(one => choose(one, { peeks: true }));
    expect(peeked[0]).not.toEqual(peeked[1]);
  });
});
