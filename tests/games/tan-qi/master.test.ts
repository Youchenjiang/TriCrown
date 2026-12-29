import { State, engine } from '../../../src/games/tan-qi/engine';
import { foresee } from '../../../src/games/tan-qi/mind';
import { PERSONALITIES, likingOf, personalityOf } from '../../../src/games/tan-qi/personalities';
import type { Spot } from '../../../src/games/tan-qi/physics';
import { isTeam, mirror } from '../../../src/games/tan-qi/places';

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
    PERSONALITIES.forEach(({ favourite, teams }) =>
      [2, 3].forEach(playerCount => {
        expect(teams[playerCount].length).toBeGreaterThan(3);
        teams[playerCount].forEach(team => {
          expect(isTeam(team)).toBe(true);
          expect(isTeam(mirror(team))).toBe(true);
          expect(team[0][1]).toBe(favourite);
        });
      })
    );
  });

  it('should be none for whoever begins with something else', () => {
    const state = position({ 0: [0, 0], 5: [100, 0] }, 0);
    expect(personalityOf(state, 0)!.id).toBe('central');
    expect(personalityOf({ ...state, kinds: state.kinds.map(() => 4) }, 0)).toBeNull();
  });

  it('should like different things', () => {
    const [bold, central, steady] = PERSONALITIES;
    const before = position({ 0: [0, 500], 1: [0, 300], 5: [0, -900] }, 0);
    const knocked = position({ 0: [0, 500], 1: [0, 300] }, 1);
    const lost = position({ 0: [0, 500], 5: [0, -900] }, 1);
    const back = position({ 0: [0, 100], 1: [0, 300], 5: [0, -900] }, 1);
    const gain = (who: typeof bold, after: State) =>
      likingOf(who, before, after, 0) - likingOf(who, before, before, 0);
    expect(gain(bold, knocked)).toBeGreaterThan(0);
    expect(gain(steady, knocked)).toBe(0);
    expect(gain(steady, lost)).toBeLessThan(0);
    expect(gain(central, back)).toBeGreaterThan(0);
    expect(gain(bold, back)).toBe(0);
  });
});
