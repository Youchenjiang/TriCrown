import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addOutcomes,
  countGames,
  outcomesOf,
  ownScore,
  readTallies,
  useScores,
} from '../../../src/store/scoreStore';

const store = () => useScores.getState();
const tally = (wins: number, losses: number, draws: number) => ({ wins, losses, draws });

beforeEach(() => useScores.setState({ own: null, room: null }));
afterEach(() => jest.restoreAllMocks());

it('should tell what a decided game was for each player', () => {
  expect(outcomesOf(1, [false, false, true])).toEqual(['loss', 'win', 'loss']);
  // Whoever was knocked out before a draw has lost
  expect(outcomesOf(null, [true, false, false])).toEqual(['loss', 'draw', 'draw']);
  expect(outcomesOf(null, [true, true])).toEqual(['draw', 'draw']);
});

it('should add up, and leave out who had not lost yet when the others left', () => {
  const first = addOutcomes(null, ['win', 'loss', 'loss']);
  const second = addOutcomes(first, ['loss', null, null]);
  expect(second).toEqual([tally(1, 1, 0), tally(0, 1, 0), tally(0, 1, 0)]);
  expect(countGames(second)).toBe(2);
  expect(countGames(null)).toBe(0);
});

it('should begin anew with other players, and after a long break', () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(0);
  store().count('a|you|easy', ['win', 'loss']);
  store().count('a|you|easy', ['draw', 'draw']);
  expect(ownScore(store().own, 'a|you|easy')).toEqual([tally(1, 0, 1), tally(0, 1, 1)]);
  expect(ownScore(store().own, 'b|you|easy')).toBeNull();
  store().count('a|you|hard', ['loss', 'win']);
  expect(ownScore(store().own, 'a|you|hard')).toEqual([tally(0, 1, 0), tally(1, 0, 0)]);
  clock.mockReturnValue(5 * 60 * 60 * 1000);
  expect(ownScore(store().own, 'a|you|hard')).toBeNull();
  store().count('a|you|hard', ['loss', 'win']);
  expect(countGames(store().own!.tallies)).toBe(1);
});

it('should follow everybody who changes places', () => {
  store().count('a|you|easy|hard|team', ['win', 'loss', 'loss']);
  store().count('a|you|hard|easy|team', ['loss', 'win', 'loss']);
  const [you, easy, hard] = [tally(1, 1, 0), tally(0, 2, 0), tally(1, 1, 0)];
  expect(ownScore(store().own, 'a|you|hard|easy|team')).toEqual([you, hard, easy]);
  expect(ownScore(store().own, 'a|you|easy|hard|team')).toEqual([you, easy, hard]);
  // Another opponent, another game, or other rules
  ['a|you|hard|hard|team', 'a|you|hard|team', 'b|you|hard|easy|team', 'a|you|hard|easy'].forEach(
    key => expect(ownScore(store().own, key)).toBeNull()
  );

  // Two of one kind go by the order they sit in
  store().count('a|hard|easy|hard', ['win', 'draw', 'loss']);
  expect(ownScore(store().own, 'a|hard|hard|easy')).toEqual([
    tally(1, 0, 0),
    tally(0, 1, 0),
    tally(0, 0, 1),
  ]);
});

it('should read only what is a score', () => {
  expect(readTallies([tally(1, 2, 0), tally(2, 1, 0)], 2)).toHaveLength(2);
  expect(readTallies([tally(1, 2, 0)], 2)).toBeNull();
  for (const data of [undefined, null, [], 'x', [null], [tally(-1, 0, 0)], [{ wins: 1 }]]) {
    expect(readTallies(data)).toBeNull();
  }
});

it('should be there again after the app was closed', async () => {
  const saved = { key: 'a|you|easy', tallies: [tally(2, 1, 0), tally(1, 2, 0)], at: Date.now() };
  const read = AsyncStorage.getItem as jest.Mock;
  read.mockResolvedValueOnce(JSON.stringify(saved));
  await store().restore();
  expect(store().own).toEqual(saved);

  useScores.setState({ own: null });
  read.mockResolvedValueOnce(JSON.stringify({ ...saved, key: 1 }));
  await store().restore();
  expect(store().own).toBeNull();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  read.mockResolvedValueOnce('{');
  await store().restore();
  expect(warn).toHaveBeenCalled();
  expect(store().own).toBeNull();
});
