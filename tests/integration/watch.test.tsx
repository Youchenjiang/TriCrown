/**
 * Only computers play and whoever holds the phone looks on: choosing it, stopping it, its speed,
 * and what is left of it afterwards
 */

import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import App from '../../App';
import { BOARD_GAMES, findGame } from '../../src/games';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { useScores } from '../../src/store/scoreStore';
import { lastCapture } from '../helpers/lastCapture';

const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const press = (text: string) => fireEvent.press(screen.getByText(text));
const pressIcon = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const sit = (place: string, from: string, to: string) => {
  pressIcon(`${place}：${from}`);
  fireEvent.press(screen.getByRole('radio', { name: to }));
};

beforeEach(() => {
  jest.useFakeTimers();
  useScores.setState({ own: null, room: null });
  useBoardGames.setState({
    owns: {},
    others: {},
    plays: {},
    apart: null,
    pastPlays: [],
    records: {},
  });
  useGameStore.setState({
    own: 'you',
    others: ['easy', 'easy'],
    teamsUp: false,
    cheats: false,
    pace: 'normal',
    playbackSpeed: 1,
    introducedModeIds: ['classic', 'three-kingdoms', ...BOARD_GAMES.map(({ id }) => id)],
    match: null,
    history: [],
    records: {},
    pastGames: [],
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function openTable(name: string) {
  render(<App />);
  await act(async () => {});
  press(name);
}

const GAMES: [name: string, id: string | null, count: number][] = [
  ['暗棋', null, 3],
  ['暗棋', null, 2],
  ...BOARD_GAMES.flatMap(({ id, name, playerCounts }) =>
    playerCounts.map((count): [string, string, number] => [name, id, count])
  ),
];
const playOf = (id: string | null) => {
  if (id) return useBoardGames.getState().plays[id];
  const { seats, history } = useGameStore.getState();
  return { seats, steps: history };
};

/** Always the same numbers, one after the other */
function countOn(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** What decides a whole game among easy computers, for one of them */
function playThrough(id: string, state: unknown) {
  const { engine, chooseAction } = findGame(id)!;
  const options = { random: countOn(4), isPastDeadline: () => true, recent: [] };
  const first = state;
  for (let i = 0; i < 9000; i++) {
    const [player] = engine.playersToAct(state);
    const action = chooseAction(engine.viewFor(state, player), player, 'easy', options);
    const next = engine.apply(state, player, action);
    const result = engine.result(next);
    if (result && result.winner !== null) return { state, player, action };
    state = result ? first : next; // Another try after a draw
  }
  throw new Error('No end');
}

describe('A seat for a computer in place of the person', () => {
  it('should go for the others too when people sat there, and come back with them', async () => {
    useGameStore.setState({ others: ['friend', 'easy'] });
    await openTable('暗棋');
    sit('這邊', '你', '電腦困難');
    expect(screen.getByRole('button', { name: '這邊：電腦困難' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '左邊：電腦普通' })).toBeTruthy();
    expect(screen.queryByText('更多')).toBeNull(); // Teams and cheats are for a person
    sit('左邊', '電腦普通', '朋友');
    expect(screen.getByRole('button', { name: '這邊：你' })).toBeTruthy();
  });

  it('should be remembered for every game by itself', async () => {
    await openTable('跳棋');
    sit('這邊', '你', '電腦簡單');
    pressIcon('選單');
    press('黑白棋');
    expect(screen.getByRole('button', { name: '這邊：你' })).toBeTruthy();
  });
});

describe('Changing sides', () => {
  const swap = () => screen.queryByRole('button', { name: '左右對調' });
  const sides = () =>
    ['左邊', '右邊']
      .map(side => screen.getByLabelText(new RegExp(`^${side}：`)).props)
      .map(({ accessibilityLabel }) => accessibilityLabel.slice(3));

  it.each(['暗棋', ...BOARD_GAMES.map(({ name }) => name)])(
    'should take one press in %s, and only where it makes a difference',
    async name => {
      await openTable(name);
      const [level] = sides();
      expect(swap()).toBeNull(); // Two of the same
      sit('右邊', level, '朋友');
      fireEvent.press(swap()!);
      expect(sides()).toEqual(['朋友', level]);
      fireEvent.press(swap()!);
      expect(sides()).toEqual([level, '朋友']);
      sit('左邊', level, '不坐人');
      expect(swap()).toBeNull();
    }
  );

  it('should be left to chance with another phone', async () => {
    useGameStore.setState({ others: ['guest', 'easy'] });
    await openTable('暗棋');
    expect(swap()).toBeNull();
  });

  it('should bring the score along', async () => {
    useGameStore.setState({ others: ['easy', 'hard'] });
    useScores.getState().count('three-kingdoms|you|easy|hard', ['loss', 'loss', 'win']);
    await openTable('暗棋');
    fireEvent.press(swap()!);
    press('開始');
    const banner = within(screen.getByTestId('round-banner'));
    expect(banner.getByText('第 2 局')).toBeTruthy();
    expect(banner.getAllByText(/勝/).map(({ props }) => props.children)).toEqual([
      '0 勝 1 敗',
      '1 勝 0 敗',
      '0 勝 1 敗',
    ]);
  });
});

describe('The button at the table', () => {
  const buttons = () =>
    screen.getAllByText(/^(開始|繼續|新的一局|看電腦下)$/).map(({ props }) => props.children);

  it.each(['暗棋', ...BOARD_GAMES.map(({ name }) => name)])(
    'should say in %s that nobody here is going to play',
    async name => {
      await openTable(name);
      expect(buttons()).toEqual(['開始']);
      sit('這邊', '你', '電腦簡單');
      expect(buttons()).toEqual(['看電腦下']);
      expect(screen.getByRole('button', { name: '看電腦下' })).toBeTruthy();
      sit('這邊', '電腦簡單', '你');
      expect(buttons()).toEqual(['開始']);
    }
  );

  it.each(['暗棋', '跳棋'])('should offer both beside an unfinished game in %s', async name => {
    await openTable(name);
    press('開始');
    if (name === '暗棋') act(() => useGameStore.getState().flipPiece(0));
    else {
      const { plays, act: play } = useBoardGames.getState();
      const { engine, id } = findGame('three-checkers')!;
      const { state } = plays[id];
      const [player] = engine.playersToAct(state);
      act(() => play(id, player, engine.legalActions(state, player)[0]));
    }
    pressIcon('選單');
    press(name);
    expect(buttons()).toEqual(['繼續', '新的一局']);
    sit('這邊', '你', '電腦簡單');
    expect(buttons()).toEqual(['看電腦下', '繼續']);
    press('看電腦下');
    press('重新開始');
    wait(10_000);
    pressIcon('選單');
    press(name);
    // Both would be watching now, so the new one says that it is new
    expect(buttons()).toEqual(['繼續', '新的一局']);
  });
});

describe('Watching', () => {
  it.each(GAMES)('should go on by itself in %s (%s) with %i', async (name, id, count) => {
    // Easy computers can be mated within a few moves, and then there is nothing to count
    jest.spyOn(Math, 'random').mockImplementation(countOn(4));
    const others = count === 2 ? (['easy', 'empty'] as const) : (['easy', 'easy'] as const);
    if (id) act(() => useBoardGames.setState({ others: { [id]: [...others] } }));
    else useGameStore.setState({ others: [...others] });
    await openTable(name);
    if (id) act(() => useBoardGames.setState({ others: { [id]: [...others] } }));
    sit('這邊', '你', '電腦簡單');
    press('看電腦下');
    const seats = Array(count).fill('easy');
    expect(playOf(id).seats).toEqual(seats);
    expect(screen.queryByLabelText('悔棋')).toBeNull();
    expect(screen.queryByLabelText('提示')).toBeNull();

    const goOn = (ms: number) => {
      const before = playOf(id).steps.length;
      for (let i = 0; i < ms / 50; i++) wait(50);
      return playOf(id).steps.length - before;
    };
    goOn(3000); // Past what some prepare first
    const usual = goOn(6000);
    expect(usual).toBeGreaterThan(0);

    pressIcon('暫停');
    goOn(4000); // What was on its way may still land
    expect(goOn(4000)).toBe(0);
    pressIcon('播放');
    pressIcon('速度 1 倍');
    pressIcon('速度 2 倍');
    expect(goOn(6000)).toBeGreaterThan(usual * 2);
    expect(screen.queryByText(/你/)).toBeNull();
    expect(screen.queryByTestId('out-banner')).toBeNull();
    expect(screen.queryByText('再來一局')).toBeNull();
  });

  it.each(BOARD_GAMES.map(({ id, name }) => [name, id]))(
    'should end without a loser at this phone in %s',
    async (name, id) => {
      await openTable(name);
      act(() => useBoardGames.setState({ others: { [id]: ['easy', 'hard'] } }));
      sit('這邊', '你', '電腦普通');
      press('看電腦下');
      const play = useBoardGames.getState().plays[id];
      const { state, player, action } = playThrough(id, play.state);
      const steps = [{ player, action, before: state }];
      act(() => useBoardGames.setState({ plays: { [id]: { ...play, state, steps } } }));
      act(() => useBoardGames.getState().act(id, player, action));
      const { pastPlays, records, plays } = useBoardGames.getState();
      const winner = findGame(id)!.engine.result(plays[id].state)!.winner!;
      for (let i = 0; i < 120 && !screen.queryByTestId('ending-watched'); i++) wait(100);
      fireEvent.press(screen.getByTestId('ending-watched'));
      expect(screen.getByText(`電腦${'一二三'[winner]}贏了！`)).toBeTruthy();
      expect(screen.queryByText(/你|輸/)).toBeNull();

      expect(records).toEqual({});
      expect(pastPlays[0]).toMatchObject({ ownColor: null, outcome: 'win' });
      expect(useScores.getState().own!.tallies[winner].wins).toBe(1);

      press('再來一局');
      expect(screen.getByText('第 2 局')).toBeTruthy();
      const before = playOf(id).steps.length;
      wait(3000);
      expect(playOf(id).steps.length).toBeGreaterThan(before);

      pressIcon('選單');
      pressIcon('歷史對局');
      expect(screen.getByText(new RegExp(`^${name}・觀戰・簡單・普通・困難$`))).toBeTruthy();
      expect(screen.getByText(/^.方贏$/)).toBeTruthy();
    }
  );

  it('should end the same way in 暗棋, off the record', async () => {
    useGameStore.setState({ others: ['easy', 'empty'], cheats: true, teamsUp: true });
    await openTable('暗棋');
    sit('這邊', '你', '電腦普通');
    press('看電腦下');
    expect(useGameStore.getState()).toMatchObject({ matchCheat: null, matchTeamsUp: false });
    act(() => useGameStore.setState({ match: lastCapture() }));
    act(() => useGameStore.getState().capturePiece(0, 1));
    wait(1150);
    fireEvent.press(screen.getByTestId('ending-watched'));
    expect(screen.getByText('電腦一贏了！')).toBeTruthy();
    expect(useGameStore.getState().records).toEqual({});
    expect(useScores.getState().own!.tallies).toHaveLength(2);
    press('選單');
    pressIcon('歷史對局');
    expect(screen.getByText('經典暗棋・觀戰・簡單・普通')).toBeTruthy();
    expect(screen.getByText('紅方贏')).toBeTruthy();
  });

  it('should show every army to whoever watches, but not to the computers', async () => {
    // Once a commander falls everybody may know that flag, so always a game where none does so soon
    jest.spyOn(Math, 'random').mockImplementation(countOn(4));
    const army = findGame('three-luzhanqi')!;
    const views: string[][] = [];
    const choose = army.chooseAction;
    const spy = jest.spyOn(army, 'chooseAction').mockImplementation((view, player, ...rest) => {
      const { armies } = view as { armies: string[] };
      views.push(armies.filter((_, side) => side !== player && armies[side] !== ''));
      return choose(view, player, ...rest);
    });
    await openTable('軍棋');
    act(() => useBoardGames.setState({ others: { [army.id]: ['easy', 'easy'] } }));
    sit('這邊', '你', '電腦簡單');
    press('看電腦下');
    for (let i = 0; i < 200; i++) wait(50);
    // Nothing but the same sign for unknown on every piece of the others
    expect(views.length).toBeGreaterThan(5);
    views.flat().forEach(others => expect(new Set(others).size).toBe(1));
    // 25 each, less what has been taken, all with their names up
    const { state } = useBoardGames.getState().plays[army.id] as { state: { armies: string[] } };
    expect(state.armies.every(names => new Set(names).size > 5)).toBe(true);
    expect(screen.getAllByText('工兵', { exact: false }).length).toBeGreaterThan(5);
    spy.mockRestore();
  });
});
