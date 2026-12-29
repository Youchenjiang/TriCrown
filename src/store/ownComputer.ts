/**
 * Zustand store for somebody's own computer: its habits, the program they pasted, and the game
 * they last tried it on. Only the web version has it.
 */

import { create } from 'zustand';
import type { Character, Trait } from '../bots/character';
import type { Level } from '../games/types';
import { MOST, balance, turnTo } from '../bots/character';
import { EXAMPLES } from '../bots/examples';
import type { Mistake, Sitter } from '../bots/sandbox/messages';
import { LEVELS } from './seats';
import { recall, remember } from './storage';

const KEY = '@tricrown:own-computer';
/** The one that shows best what a program can look like */
const FIRST_EXAMPLE = EXAMPLES[1].code;

interface Kept {
  /** Of the games on the home screen */
  gameId: string;
  players: 2 | 3;
  /** Id of the board, for a game that has several */
  board: string | null;
  /** The person plays too, instead of only looking on */
  joins: boolean;
  /** Who sits at the table; with fewer places the last ones stay empty */
  sitters: Sitter[];
  /** To play one after the other */
  games: number;
  isProgram: boolean;
  /** Without a program: the level it thinks like */
  brain: Level;
  code: string;
  /** By game, because the habits differ */
  characters: Record<string, Character>;
}

interface OwnComputerState extends Kept {
  isRestored: boolean;
  /** What went wrong in a game against the person; not kept */
  mistake: Mistake | null;
  change: (what: Partial<Kept>) => void;
  setTrait: (gameId: string, trait: Trait, value: number) => void;
  restore: () => Promise<void>;
}

const FIRST: Kept = {
  gameId: 'dark-chess',
  players: 3,
  board: null,
  joins: false,
  sitters: ['own', 'normal', 'normal'],
  games: 100,
  isProgram: false,
  brain: 'hard',
  code: FIRST_EXAMPLE,
  characters: {},
};

const isCharacter = (value: unknown): value is Character =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every(n => Number.isInteger(n) && n >= 0 && n <= MOST);

export const MOST_GAMES = 1000;
const SITTERS: unknown[] = ['own', ...LEVELS];
const isTable = (value: unknown): value is Sitter[] =>
  Array.isArray(value) && value.length === 3 && value.every(sitter => SITTERS.includes(sitter));
const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MOST_GAMES;

/** Whatever of it can be used */
function read(text: string | null): Partial<Kept> {
  const kept = JSON.parse(text ?? '{}') ?? {};
  const { gameId, players, board, joins, sitters, games, isProgram, brain, code, characters } =
    kept;
  return {
    ...(typeof gameId === 'string' && { gameId }),
    ...((players === 2 || players === 3) && { players }),
    ...(typeof board === 'string' && { board }),
    ...(typeof joins === 'boolean' && { joins }),
    ...(isTable(sitters) && { sitters }),
    ...(isCount(games) && { games }),
    ...(typeof isProgram === 'boolean' && { isProgram }),
    ...(LEVELS.includes(brain) && { brain }),
    ...(typeof code === 'string' && { code }),
    characters: Object.fromEntries(
      Object.entries(characters ?? {})
        .filter((entry): entry is [string, Character] => isCharacter(entry[1]))
        // Until 1.8.0 all of them could be at their highest
        .map(([id, character]) => [id, balance(id, character)])
    ),
  };
}

export const useOwnComputer = create<OwnComputerState>((set, get) => {
  const change = (what: Partial<Kept>) => {
    set({ ...what, mistake: null });
    const { gameId, players, board, joins, sitters, games } = get();
    const { isProgram, brain, code, characters } = get();
    const table = { gameId, players, board, joins, sitters, games };
    remember(KEY, JSON.stringify({ ...table, isProgram, brain, code, characters }));
  };
  return {
    ...FIRST,
    isRestored: false,
    mistake: null,
    change,
    setTrait: (gameId, trait, value) => {
      const { characters } = get();
      change({
        characters: {
          ...characters,
          [gameId]: turnTo(gameId, characters[gameId], trait, value),
        },
      });
    },
    restore: async () => {
      if (get().isRestored) return;
      try {
        set(read(await recall(KEY)));
      } catch (error) {
        console.warn('Could not read the own computer', error);
      }
      set({ isRestored: true });
    },
  };
});
