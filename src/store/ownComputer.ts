/**
 * Zustand store for somebody's own computer: its habits, the program they pasted, and the game
 * they last tried it on. Only the web version has it.
 */

import { create } from 'zustand';
import type { Character, Trait } from '../bots/character';
import { MOST } from '../bots/character';
import { EXAMPLES } from '../bots/examples';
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
  isProgram: boolean;
  code: string;
  /** By game, because the habits differ */
  characters: Record<string, Character>;
}

interface OwnComputerState extends Kept {
  isRestored: boolean;
  change: (what: Partial<Kept>) => void;
  setTrait: (gameId: string, trait: Trait, value: number) => void;
  restore: () => Promise<void>;
}

const FIRST: Kept = {
  gameId: 'dark-chess',
  players: 3,
  board: null,
  isProgram: false,
  code: FIRST_EXAMPLE,
  characters: {},
};

const isCharacter = (value: unknown): value is Character =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every(n => Number.isInteger(n) && n >= 0 && n <= MOST);

/** Whatever of it can be used */
function read(text: string | null): Partial<Kept> {
  const kept = JSON.parse(text ?? '{}') ?? {};
  const { gameId, players, board, isProgram, code, characters } = kept;
  return {
    ...(typeof gameId === 'string' && { gameId }),
    ...((players === 2 || players === 3) && { players }),
    ...(typeof board === 'string' && { board }),
    ...(typeof isProgram === 'boolean' && { isProgram }),
    ...(typeof code === 'string' && { code }),
    characters: Object.fromEntries(
      Object.entries(characters ?? {}).filter((entry): entry is [string, Character] =>
        isCharacter(entry[1])
      )
    ),
  };
}

export const useOwnComputer = create<OwnComputerState>((set, get) => {
  const change = (what: Partial<Kept>) => {
    set(what);
    const { gameId, players, board, isProgram, code, characters } = get();
    remember(KEY, JSON.stringify({ gameId, players, board, isProgram, code, characters }));
  };
  return {
    ...FIRST,
    isRestored: false,
    change,
    setTrait: (gameId, trait, value) => {
      const { characters } = get();
      change({
        characters: { ...characters, [gameId]: { ...characters[gameId], [trait]: value } },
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
