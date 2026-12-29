/**
 * A computer with a character of its own: the brain of one of the levels, and a few habits, each
 * from 0 to 10
 * Pure TypeScript - NO React dependencies
 */

import type { Level, Style, Trait } from '../games/types';

export type { Trait };
export type Character = Partial<Record<Trait, number>>;

/** Which level it thinks like, and what else it is like */
export interface Habits {
  level: Level;
  character: Character;
}

export const MOST = 10;
/** Where every slider begins */
export const USUAL = 5;

/** Where a habit goes by another name */
const OTHER_NAMES: Record<string, Partial<Record<Trait, string>>> = {
  'tan-qi': { greed: '愛撞人' },
  'three-reversi': { greed: '愛翻多' },
};
export const nameTrait = (gameId: string, trait: Trait): string =>
  OTHER_NAMES[gameId]?.[trait] ?? TRAIT_NAMES[trait];

export const TRAIT_NAMES: Record<Trait, string> = {
  greed: '愛吃子',
  care: '愛防守',
  chase: '專打領先',
  curious: '愛翻棋',
  rush: '往前衝',
  together: '不丟下隊友',
};

/** The habits that make a difference in a game, most telling first */
const TRAITS: Record<string, Trait[]> = {
  'three-kingdoms': ['greed', 'care', 'chase', 'curious'],
  classic: ['greed', 'care', 'curious'],
  'three-checkers': ['rush', 'together'],
  'three-reversi': ['greed', 'care'],
  'three-luzhanqi': ['greed', 'care', 'chase'],
  'tan-qi': ['greed', 'care', 'chase'],
  'three-xiangqi': ['greed', 'care', 'chase'],
};
export const traitsOf = (gameId: string): Trait[] => TRAITS[gameId] ?? ['greed', 'care'];

/** What all habits of a game come to together: more of one is always less of the others */
export const pointsOf = (gameId: string): number => traitsOf(gameId).length * USUAL;

/** Hands out whole points in the proportion of the weights, no more than MOST to anybody */
function handOut(points: number, weights: number[]): number[] {
  const parts = weights.map(() => 0);
  for (let left = points; left > 0; left--) {
    // To whoever is furthest behind their share
    const behind = weights.map((weight, i) =>
      parts[i] >= MOST ? Infinity : (parts[i] + 1) / Math.max(weight, 0.01)
    );
    parts[behind.indexOf(Math.min(...behind))]++;
  }
  return parts;
}

/** The habits as the sliders show them, which always come to the same together */
export function balance(gameId: string, character: Character = {}): Character {
  const traits = traitsOf(gameId);
  const values = traits.map(trait => character[trait] ?? USUAL);
  const isRight = values.reduce((sum, value) => sum + value, 0) === pointsOf(gameId);
  const parts = isRight ? values : handOut(pointsOf(gameId), values);
  return Object.fromEntries(traits.map((trait, i) => [trait, parts[i]]));
}

/** One slider moves, and the others make room for it or take what it gives up */
export function turnTo(
  gameId: string,
  character: Character | undefined,
  trait: Trait,
  value: number
): Character {
  const now = balance(gameId, character);
  const others = traitsOf(gameId).filter(other => other !== trait);
  const parts = handOut(
    pointsOf(gameId) - value,
    others.map(other => now[other]!)
  );
  return { [trait]: value, ...Object.fromEntries(others.map((other, i) => [other, parts[i]])) };
}

/** A slider at its end is a strong habit, but nobody throws a game away for it */
const LEAST = 0.25;

/** What the computers of the games make of it: in the middle a level plays as it always does */
export function toStyle(gameId: string, character: Character): Style {
  const balanced = balance(gameId, character);
  return Object.fromEntries(
    traitsOf(gameId).map(trait => [trait, LEAST + (1 - LEAST) * (balanced[trait]! / USUAL)])
  );
}
