import { renderHook } from '@testing-library/react-native';
import { useStartScore } from '../../../src/components/useStartScore';
import type { Tally } from '../../../src/store/scoreStore';

const score = (losses: number): Tally[] => [{ wins: 0, losses, draws: 0 }];
const start = { gameId: 2, isAtStart: true, isEnded: false, tallies: score(1), isExpected: false };
const show = (first: typeof start) =>
  renderHook((course: typeof start) => useStartScore(course).startTallies, { initialProps: first });

it('should tell the score a game began with, whatever is counted later', () => {
  const { result, rerender } = show(start);
  expect(result.current).toEqual(score(1));
  rerender({ ...start, isAtStart: false, tallies: score(2) });
  expect(result.current).toEqual(score(1));
});

it('should wait for a game that is still being played out, even past the first action', () => {
  const { result, rerender } = show({ ...start, isExpected: true });
  expect(result.current).toBeNull();
  rerender({ ...start, isAtStart: false, isExpected: true });
  expect(result.current).toBeNull();
  // Counted and no longer expected, both at once
  rerender({ ...start, isAtStart: false, tallies: score(2) });
  expect(result.current).toEqual(score(2));
  rerender({ ...start, isAtStart: false, tallies: score(3) });
  expect(result.current).toEqual(score(2));
});

it('should say nothing about a game that was already going on', () => {
  expect(show({ ...start, isAtStart: false }).result.current).toBeNull();
});
