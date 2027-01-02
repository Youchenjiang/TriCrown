import game from '../../../src/games/tan-qi';
import { State, engine } from '../../../src/games/tan-qi/engine';
import { foresee } from '../../../src/games/tan-qi/mind';
import {
  Liking,
  PERSONALITIES,
  WAYS,
  likingAfterwards,
  likingOf,
  personalityOf,
} from '../../../src/games/tan-qi/personalities';
import type { Spot } from '../../../src/games/tan-qi/physics';
import { isTeam, mirror } from '../../../src/games/tan-qi/places';
import { ANIMALS } from '../../../src/store/animals';

const NOTHING: Liking = {
  greed: 0,
  care: 0,
  home: 0,
  fling: 0,
  lead: 0,
  peace: 0,
  heft: 0,
  gap: 0,
  haste: 0,
};

/** Two players, whose pieces are 0 to 4 and 5 to 9, one of each kind */
function position(places: Record<number, Spot>, turn: number, changes: Partial<State> = {}): State {
  const spots = Array.from({ length: 10 }, (_, piece) => places[piece] ?? null);
  return {
    ...engine.start(2, () => 0),
    ready: [true, true],
    spots,
    kinds: spots.map((_, piece) => piece % 5),
    turn,
    round: 5,
    count: 9,
    ...changes,
  };
}

describe('What the master foresees', () => {
  it('should know how a game that is over ended', () => {
    expect(foresee(position({ 0: [0, 0] }, 0))).toEqual([1, 0]);
    const drawn = foresee(position({ 0: [0, 0], 5: [100, 100] }, 0, { round: 26 }));
    expect(drawn[0]).toBe(drawn[1]);
    expect(drawn[0]).toBeLessThan(0.5);
  });

  it('should rather have more pieces', () => {
    const [own, other] = foresee(
      position({ 0: [0, 300], 1: [200, 200], 2: [-200, 200], 5: [0, -300] }, 1)
    );
    expect(own).toBeGreaterThan(0.6);
    expect(other).toBeLessThan(0.4);
  });

  it('should see a trap: a piece at the edge in front of a rider is lost when the rider shoots', () => {
    const places = { 1: [0, 300], 6: [0, 800] } as Record<number, Spot>;
    const [whenItShoots] = foresee(position(places, 0));
    const [whenItWaits] = foresee(position(places, 1));
    expect(whenItShoots).toBeGreaterThan(0.75);
    expect(whenItShoots).toBeGreaterThan(whenItWaits + 0.1);
  });

  it('should tell for three, and give nobody a chance who is out', () => {
    const spots: (Spot | null)[] = Array.from({ length: 15 }, () => null);
    spots[0] = [0, 300];
    spots[1] = [100, 100];
    spots[5] = [-300, -300];
    const state: State = {
      ...engine.start(3, () => 0),
      ready: [true, true, true],
      spots,
      round: 5,
      count: 12,
    };
    const chances = foresee(state);
    expect(chances).toHaveLength(3);
    expect(chances[2]).toBe(0);
    expect(chances[0]).toBeGreaterThan(chances[1]);
  });
});

describe('Personalities', () => {
  it('should bring teams that are allowed, their favourite first', () => {
    PERSONALITIES.forEach(({ favourite, hard, master }) =>
      [hard, master].forEach(ways =>
        [2, 3].forEach(playerCount => {
          const { teams } = ways[playerCount];
          expect(teams.length).toBeGreaterThan(3);
          teams.forEach(team => {
            expect(isTeam(team)).toBe(true);
            expect(isTeam(mirror(team))).toBe(true);
            expect(team[0][1]).toBe(favourite);
          });
        })
      )
    );
  });

  it('should be told by the first piece, and only in games from now on', () => {
    const state = position({ 0: [0, 0], 5: [100, 0] }, 0);
    const words = PERSONALITIES.map(({ word, favourite }) => {
      const now = { ...state, kinds: state.kinds.map(() => favourite) };
      expect(personalityOf(now, 1)!.word).toBe(word);
      return word;
    });
    expect(new Set(words).size).toBe(5);
    expect(personalityOf({ ...state, soldier: undefined }, 0)).toBeNull();
  });

  it('should go with the animal, one for each mood, and never change with it', () => {
    const options = { random: Math.random, isPastDeadline: () => false, recent: [] };
    ANIMALS.forEach(animal => {
      expect(WAYS[animal].length).toBeGreaterThan(1);
      (['hard', 'master'] as const).forEach(level =>
        WAYS[animal].forEach(({ id }, i) =>
          Array.from({ length: 5 }).forEach(() => {
            const character = { animal, mood: (i + 0.5) / WAYS[animal].length };
            const state = engine.start(2, () => 0);
            const ready = game.chooseAction(state, 1, level, { ...options, character });
            const then = engine.apply(state, 1, ready);
            expect(personalityOf(then, 1)!.id).toBe(id);
          })
        )
      );
    });
  });

  it('should like different things', () => {
    const before = position({ 0: [0, 500], 1: [0, 300], 5: [0, -900] }, 0);
    const like = (liking: Partial<Liking>, after: State, from = before) =>
      likingOf({ ...NOTHING, ...liking }, from, after, 0);
    const gain = (liking: Partial<Liking>, after: State) =>
      like(liking, after) - like(liking, before);
    const knocked = position({ 0: [0, 500], 1: [0, 300] }, 1);
    const lost = position({ 0: [0, 500], 5: [0, -900] }, 1);
    const back = position({ 0: [0, 100], 1: [0, 300], 5: [0, -900] }, 1);
    expect(gain({ greed: 1 }, knocked)).toBe(1);
    expect(gain({ care: 1 }, knocked)).toBe(0);
    expect(gain({ care: 1 }, lost)).toBe(-1);
    expect(gain({ home: 4 }, back)).toBeGreaterThan(0);
    expect(gain({ greed: 1 }, back)).toBe(0);
    // Near the others, or away from them
    const near = position({ 0: [0, -600], 1: [0, 300], 5: [0, -900] }, 1);
    expect(gain({ gap: -10 }, near)).toBeGreaterThan(0);
    expect(gain({ gap: 5 }, near)).toBeLessThan(0);
    // Pushed about, but still there; and who did it
    const pushed = position({ 0: [0, 500], 1: [0, 300], 5: [50, -950] }, 1);
    expect(gain({ peace: 1 }, pushed)).toBe(-1);
    expect(gain({ peace: 1 }, knocked)).toBe(0);
    const by = (piece: number, state = pushed): State => ({
      ...state,
      last: { piece, dx: 0, dy: -100, radius: 1000, isFenced: false, spots: before.spots },
    });
    expect(gain({ fling: 1 }, by(3))).toBe(1);
    expect(gain({ fling: 1 }, by(1))).toBe(0);
    expect(gain({ heft: 1 }, by(2))).toBe(1);
    expect(gain({ heft: 1 }, by(1))).toBe(0);
  });

  it('should like to fly most while somebody has more pieces', () => {
    const flying = (places: Record<number, Spot>) => {
      const from = position(places, 0);
      const last = { piece: 3, dx: 0, dy: -9, radius: 1000, isFenced: false, spots: from.spots };
      return likingOf({ ...NOTHING, fling: 1, lead: 2 }, from, { ...from, last }, 0);
    };
    expect(flying({ 3: [0, 500], 5: [0, -900] })).toBe(1);
    expect(flying({ 3: [0, 500], 5: [0, -900], 6: [100, -900] })).toBe(3);
  });

  it('should like it to be over soon when it is in a hurry, whoever goes', () => {
    const before = position({ 0: [0, 500], 1: [0, 300], 5: [0, -900] }, 0);
    const traded = position({ 0: [0, 500] }, 0);
    expect(likingAfterwards({ ...NOTHING, haste: 2 }, before, traded)).toBe(4);
    expect(likingAfterwards(NOTHING, before, traded)).toBe(0);
  });

  it('should have a 象 stand in the way when it likes weight', () => {
    const steady = { ...NOTHING, heft: 1 };
    const edge = position({ 1: [0, 300], 2: [0, 700], 5: [0, -900] }, 0);
    const middle = position({ 1: [0, 300], 2: [0, 100], 5: [0, -900] }, 0);
    const gain = likingOf(steady, edge, middle, 0) - likingOf(steady, edge, edge, 0);
    expect(gain).toBeGreaterThan(0);
    // Only that one: where the others stand is all the same to it
    const other = position({ 1: [0, 100], 2: [0, 700], 5: [0, -900] }, 0);
    expect(likingOf(steady, edge, other, 0)).toBe(likingOf(steady, edge, edge, 0));
  });
});
