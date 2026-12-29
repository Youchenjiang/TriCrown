import type { AnyLevel, Style } from '../../../src/games/types';
import { chooseAction } from '../../../src/games/tan-qi/computer';
import { Action, LineUp, State, engine, isLiningUp } from '../../../src/games/tan-qi/engine';
import type { Spot } from '../../../src/games/tan-qi/physics';
import { personalityOf } from '../../../src/games/tan-qi/personalities';
import { isTeam } from '../../../src/games/tan-qi/places';
import { createRandom } from '../checkGame';

const options = (seed: number, isPastDeadline = () => false) => ({
  random: createRandom(seed),
  isPastDeadline,
  recent: [],
});

function position(places: Record<number, Spot>): State {
  const spots = Array.from({ length: 15 }, (_, piece) => places[piece] ?? null);
  const kinds = spots.map((_, piece) => piece % 5);
  const start = engine.start(3, () => 0);
  return { ...start, ready: [true, true, true], spots, kinds, round: 2, count: 3 };
}

const winnerOf = (levels: AnyLevel[], seed: number) => {
  const random = createRandom(seed);
  let state = engine.start(levels.length, random);
  while (!engine.result(state)) {
    const [player] = engine.playersToAct(state);
    const action = chooseAction(state, player, levels[player], { ...options(0), random });
    state = engine.apply(state, player, action);
  }
  return engine.result(state)!.winner;
};

describe('The computer', () => {
  it('should put its pieces in place in different ways', () => {
    const start = engine.start(3, () => 0);
    const chosen = [1, 2, 3, 4, 5, 6].map(seed =>
      chooseAction(start, 1, 'hard', options(seed * 1e8))
    );
    chosen.forEach(action => expect(isLiningUp(action)).toBe(true));
    expect(new Set(chosen.map(action => JSON.stringify(action))).size).toBeGreaterThan(1);
  });

  it('should have another personality with every game when it is a strong one', () => {
    [2, 3].forEach(playerCount => {
      const start = engine.start(playerCount, () => 0);
      (['hard', 'master'] as const).forEach(level => {
        const chosen = Array.from({ length: 80 }, (_, seed) => {
          const action = chooseAction(start, 1, level, options(seed * 1e6)) as LineUp;
          expect(isTeam(action.team)).toBe(true);
          return engine.apply(start, 1, action);
        });
        const ids = chosen.map(state => personalityOf(state, 1)!.id);
        expect(new Set(ids)).toEqual(new Set(['bold', 'central', 'steady', 'distant', 'patient']));
        expect(new Set(chosen.map(({ spots }) => JSON.stringify(spots))).size).toBeGreaterThan(12);
      });
    });
  });

  it('should push somebody off when it can', () => {
    const state = position({ 0: [0, 0], 5: [0, -880], 6: [400, 0], 10: [-400, 300] });
    const pushed = [1, 2, 3, 4, 5].filter(seed => {
      const action = chooseAction(state, 0, 'hard', options(seed));
      const { spots } = engine.apply(state, 0, action);
      return [5, 6, 10].some(piece => spots[piece] === null);
    });
    expect(pushed.length).toBeGreaterThanOrEqual(4);
  });

  it('should think of what the others will answer', () => {
    // Whoever only looks at the own shot loses both pieces here nearly every time
    const state = position({
      0: [-507, -748],
      2: [226, -774],
      6: [185, -237],
      7: [-493, -8],
      11: [69, -597],
    });
    [1, 2, 3, 4, 5].forEach(seed => {
      let now = engine.apply(
        state,
        0,
        chooseAction(state, 0, 'hard', { ...options(seed), style: {} })
      );
      while (now.turn !== 0) {
        now = engine.apply(
          now,
          now.turn,
          chooseAction(now, now.turn, 'hard', { ...options(seed), style: {} })
        );
      }
      expect(now.spots[0]).not.toBeNull();
      expect(now.spots[2]).not.toBeNull();
    });
  });

  it.each(['hard', 'master'] as const)(
    'should not take a bait at the edge that leaves it to be thrown out next (%s)',
    level => {
      // One piece against two: a rider at the edge to be had, and an elephant that waits behind it
      const spots: (Spot | null)[] = Array.from({ length: 10 }, () => null);
      [spots[0], spots[1], spots[5]] = [
        [-340, -490],
        [-42, -98],
        [-33, 199],
      ];
      const state: State = {
        ...engine.start(2, () => 0),
        ready: [true, true],
        spots,
        kinds: [1, 2, 0, 0, 0, 4, 0, 0, 0, 0],
        turn: 1,
        round: 13,
        radius: 700,
        count: 40,
      };
      [1, 2, 3, 4, 5].forEach(seed => {
        let now = engine.apply(state, 1, chooseAction(state, 1, level, options(seed)));
        if (now.turn === 0) now = engine.apply(now, 0, chooseAction(now, 0, 'hard', options(seed)));
        expect(now.spots[5]).not.toBeNull();
      });
    }
  );

  it.each(['hard', 'master'] as const)(
    'should find something to do when nobody is within reach (%s)',
    level => {
      const state = position({ 2: [0, 0], 7: [0, 980], 10: [980, 0] });
      const action = chooseAction(state, 0, level, options(1));
      expect(engine.isAllowed!(state, 0, action)).toBe(true);
    }
  );

  it.each(['hard', 'master'] as const)(
    'should stop within the time it has, however little that is (%s)',
    level => {
      let state = engine.start(3, () => 0);
      [0, 1, 2].forEach(player => {
        state = engine.apply(state, player, chooseAction(state, player, 'hard', options(player)));
      });
      [1, 10, 60, 90, 150].forEach(most => {
        let asked = 0;
        const isLate = () => ++asked > most;
        const action = chooseAction(state, state.turn, level, options(1, isLate));
        expect(engine.isAllowed!(state, state.turn, action)).toBe(true);
        // Hardly anything is tried once the time is up
        expect(asked).toBeLessThan(most + 12);
      });
    }
  );

  it('should play as usual with every habit in the middle, and otherwise with others', () => {
    const state = position({
      0: [0, 0],
      2: [500, 700],
      5: [0, -880],
      6: [640, 80],
      10: [-700, 300],
    });
    const choose = (style?: Style, seed = 1) =>
      chooseAction(state, 0, 'hard', { ...options(seed), style });
    expect(choose({ greed: 1, care: 1, chase: 1 })).toEqual(choose({}));
    expect(choose({ greed: 0.1, care: 4 })).not.toEqual(choose({ greed: 4, care: 0.1 }));
  });

  it('should answer at once when there is no time', () => {
    const state = position({ 0: [0, 0], 5: [0, -880], 10: [-400, 300] });
    const action: Action = chooseAction(
      state,
      0,
      'hard',
      options(1, () => true)
    );
    expect(engine.isAllowed!(state, 0, action)).toBe(true);
  });

  it('should win more often the harder it is', () => {
    const wins = (own: AnyLevel, other: AnyLevel) =>
      Array.from({ length: 24 }, (_, i) =>
        i % 2 === 0 ? winnerOf([own, other], i + 1) === 0 : winnerOf([other, own], i + 1) === 1
      ).filter(Boolean).length;
    expect(wins('normal', 'easy')).toBeGreaterThan(15);
    expect(wins('hard', 'normal')).toBeGreaterThan(20);
    expect(wins('hard', 'easy')).toBeGreaterThan(20);
    expect(wins('master', 'normal')).toBeGreaterThan(21);
    expect(wins('master', 'hard')).toBeGreaterThan(14);
  });
});
