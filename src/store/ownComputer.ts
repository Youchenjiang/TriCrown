/**
 * Zustand store for somebody's own computers: the habits of each or the program they pasted, and
 * the game they last tried them on. Only the web version has it.
 */

import { create } from 'zustand';
import type { Character, Trait } from '../bots/character';
import type { AnyLevel, Level } from '../games/types';
import { MOST, balance, turnTo } from '../bots/character';
import { EXAMPLES } from '../bots/examples';
import type { Mistake } from '../bots/sandbox/messages';
import { ALL_LEVELS, LEVELS } from './seats';
import { recall, remember } from './storage';

const KEY = '@tricrown:own-computer';
/** The one that shows best what a program can look like */
const FIRST_EXAMPLE = EXAMPLES[1].code;

/** Who sits somewhere: a computer of one's own, or one of the app's */
export type Sitter = 'own' | AnyLevel;

/** What one of them is made of; both ways are kept, so that one can go back and forth */
export interface OwnComputer {
  isProgram: boolean;
  /** Without a program: the level it thinks like */
  brain: Level;
  code: string;
  /** By game, because the habits differ */
  characters: Record<string, Character>;
}

export interface PlaceMistake extends Mistake {
  /** Whose it was */
  place: number;
}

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
  /** One for every place, whether it sits there or not */
  owns: OwnComputer[];
}

interface OwnComputerState extends Kept {
  isRestored: boolean;
  /** The one being made, by its place; not kept */
  place: number;
  /** What went wrong in a game against the person; not kept */
  mistake: PlaceMistake | null;
  change: (what: Partial<Kept>) => void;
  /** Lets somebody else sit there; an own computer is the next to be made */
  seat: (place: number, sitter: Sitter) => void;
  changeOwn: (place: number, what: Partial<OwnComputer>) => void;
  setTrait: (place: number, gameId: string, trait: Trait, value: number) => void;
  restore: () => Promise<void>;
}

const FIRST_OWN: OwnComputer = {
  isProgram: false,
  brain: 'hard',
  code: FIRST_EXAMPLE,
  characters: {},
};
const FIRST: Kept = {
  gameId: 'dark-chess',
  players: 3,
  board: null,
  joins: false,
  sitters: ['own', 'normal', 'normal'],
  games: 100,
  owns: [FIRST_OWN, FIRST_OWN, FIRST_OWN],
};

const isCharacter = (value: unknown): value is Character =>
  typeof value === 'object' &&
  value !== null &&
  Object.values(value).every(n => Number.isInteger(n) && n >= 0 && n <= MOST);

export const MOST_GAMES = 1000;
const SITTERS: unknown[] = ['own', ...ALL_LEVELS];
const isTable = (value: unknown): value is Sitter[] =>
  Array.isArray(value) && value.length === 3 && value.every(sitter => SITTERS.includes(sitter));
const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MOST_GAMES;

/** Whatever of it can be used */
function readOwn(kept: Partial<OwnComputer> | null | undefined): OwnComputer {
  const { isProgram, brain, code, characters } = kept ?? {};
  return {
    isProgram: isProgram === true,
    brain: LEVELS.includes(brain!) ? brain! : FIRST_OWN.brain,
    code: typeof code === 'string' ? code : FIRST_OWN.code,
    characters: Object.fromEntries(
      Object.entries(characters ?? {})
        .filter((entry): entry is [string, Character] => isCharacter(entry[1]))
        // Until 1.8.0 all of them could be at their highest
        .map(([id, character]) => [id, balance(id, character)])
    ),
  };
}

function read(text: string | null): Partial<Kept> {
  const kept = JSON.parse(text ?? '{}') ?? {};
  const { gameId, players, board, joins, sitters, games, owns } = kept;
  return {
    ...(typeof gameId === 'string' && { gameId }),
    ...((players === 2 || players === 3) && { players }),
    ...(typeof board === 'string' && { board }),
    ...(typeof joins === 'boolean' && { joins }),
    ...(isTable(sitters) && { sitters }),
    ...(isCount(games) && { games }),
    // Until 1.9.0 all places shared one, which was kept in the same words
    owns: FIRST.owns.map((_, place) => readOwn(Array.isArray(owns) ? owns[place] : kept)),
  };
}

export const useOwnComputer = create<OwnComputerState>((set, get) => {
  const change = (what: Partial<Kept>) => {
    set({ ...what, mistake: null });
    const { gameId, players, board, joins, sitters, games, owns } = get();
    remember(KEY, JSON.stringify({ gameId, players, board, joins, sitters, games, owns }));
  };
  const changeOwn = (place: number, what: Partial<OwnComputer>) =>
    change({ owns: get().owns.map((own, i) => (i === place ? { ...own, ...what } : own)) });
  return {
    ...FIRST,
    isRestored: false,
    place: 0,
    mistake: null,
    change,
    seat: (place, sitter) => {
      if (sitter === 'own') set({ place });
      change({ sitters: get().sitters.map((other, i) => (i === place ? sitter : other)) });
    },
    changeOwn,
    setTrait: (place, gameId, trait, value) => {
      const { characters } = get().owns[place];
      const character = turnTo(gameId, characters[gameId], trait, value);
      changeOwn(place, { characters: { ...characters, [gameId]: character } });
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
