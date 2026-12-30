import {
  Character,
  MOST,
  USUAL,
  balance,
  nameTrait,
  pointsOf,
  toStyle,
  traitsOf,
  turnTo,
} from '../../src/bots/character';
import { OPEN_GAMES } from '../../src/bots/games';
import { playTable } from '../../src/bots/series';
import type { Level, Trait } from '../../src/games/types';
import { createRandom } from '../games/checkGame';

const TABLES = OPEN_GAMES.flatMap(game =>
  game.playerCounts.map(players => [game.id, players, game] as const)
);
const sum = (character: Character) => Object.values(character).reduce((a, b) => a + b, 0);

describe('the sliders', () => {
  it.each(OPEN_GAMES.map(({ id }) => id))('should always come to the same in %s', id => {
    const traits = traitsOf(id);
    expect(balance(id)).toEqual(Object.fromEntries(traits.map(trait => [trait, USUAL])));
    for (const trait of traits) {
      let character: Character = {};
      for (const value of [MOST, 0, 7, 3]) {
        character = turnTo(id, character, trait, value);
        expect(character[trait]).toBe(value);
        expect(sum(character)).toBe(pointsOf(id));
        expect(Object.values(character).every(n => n >= 0 && n <= MOST)).toBe(true);
      }
    }
  });

  it('should make room in proportion, and bring back what an older version kept', () => {
    expect(turnTo('tan-qi', {}, 'greed', 9)).toEqual({ greed: 9, care: 3, chase: 3 });
    expect(balance('tan-qi', { greed: 10, care: 10, chase: 10 })).toEqual(balance('tan-qi'));
  });
});

describe('a computer with a character', () => {
  /** What one of the app's computers does in a game against others */
  const watch = async (
    [id, players, whole]: (typeof TABLES)[number],
    level: Level,
    character: Character | null,
    seed: number
  ) => {
    const game = { ...whole, mostSteps: 60 };
    const actions: string[] = [];
    const own = character ? { level, style: toStyle(id, character) } : { level };
    const sitters = Array.from({ length: players }, (_, i) => (i === 0 ? own : { level }));
    const { foul } = await playTable(sitters, {
      game,
      random: createRandom(seed),
      thinkingMs: Infinity,
      onStep: ({ last }) => last && actions.push(JSON.stringify(last)),
    });
    expect(foul).toBeNull();
    return actions;
  };

  it.each(TABLES)('should play %s with %i just like the level in the middle', async (...table) => {
    const usual = await watch(table, 'normal', null, 1);
    expect(await watch(table, 'normal', {}, 1)).toEqual(usual);
  });

  it.each(TABLES)('should play %s with %i in another way at the ends', async (...table) => {
    const [id] = table;
    for (const level of ['easy', 'normal'] as const) {
      const ways = new Set<string>();
      for (const trait of traitsOf(id) as Trait[]) {
        expect(nameTrait(id, trait)).toBeTruthy();
        for (const value of [0, MOST]) {
          ways.add((await watch(table, level, turnTo(id, {}, trait, value), 2)).join());
        }
      }
      if (level === 'normal') expect(ways.size).toBeGreaterThan(1);
    }
  });
});
