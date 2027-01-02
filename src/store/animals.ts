/**
 * Which animals sit at a table. Nobody chooses them, only how strong they are: they are drawn when
 * somebody comes to the table, no animal twice, and stay until that person leaves it.
 */

import type { Animal, AnyLevel, Character } from '../games/types';
import type { Seat } from './seats';

export const ANIMALS: readonly Animal[] = ['tiger', 'fox', 'croc', 'turtle'];

/** The other levels are nobody in particular */
export type AnimalLevel = Extract<AnyLevel, 'hard' | 'master'>;
export const isAnimalLevel = (seat: Seat): seat is AnimalLevel =>
  seat === 'hard' || seat === 'master';

/** One for each place, whoever sits there by now; the ones that are known already stay */
export function drawAnimals(known: readonly (Animal | null | undefined)[]): Animal[] {
  const left = ANIMALS.filter(animal => !known.includes(animal));
  return known.map(animal => animal ?? left.splice(Math.floor(Math.random() * left.length), 1)[0]);
}

/** For a new game: the same animals, each of them in some mood */
export const charactersFor = (
  seats: readonly Seat[],
  animals: readonly (Animal | null | undefined)[]
): (Character | null)[] =>
  seats.map((seat, player) => {
    const animal = animals[player];
    return animal && isAnimalLevel(seat) ? { animal, mood: Math.random() } : null;
  });

/** From a saved game or another phone; undefined when there is nothing to read */
export function readCharacters(saved: unknown, count: number): (Character | null)[] | undefined {
  if (!Array.isArray(saved) || saved.length !== count) return undefined;
  return saved.map(one => {
    const isKnown = ANIMALS.includes(one?.animal) && typeof one.mood === 'number';
    return isKnown ? { animal: one.animal, mood: one.mood } : null;
  });
}
