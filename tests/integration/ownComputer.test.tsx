/**
 * The page for a computer of one's own, which only the web version has. The sandbox needs a
 * browser, so here a stand-in tells what happened in it.
 */

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import type { OpenTurn } from '../../src/bots/format';
import { findOpenGame } from '../../src/bots/games';
import { Referee } from '../../src/bots/referee';
import type { SeriesRequest, SittingRequest } from '../../src/bots/sandbox/messages';
import type { TableReport } from '../../src/bots/series';
import { chooseComputerAction } from '../../src/core/ComputerPlayer';
import { findGame } from '../../src/games';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { useOnlineStore } from '../../src/store/onlineStore';
import { findRoomGame } from '../../src/store/roomGames';
import { useScores } from '../../src/store/scoreStore';
import { createRandom } from '../games/checkGame';
import { OwnComputerScreen } from '../../src/screens/OwnComputerScreen.web';
import { OwnComputer, useOwnComputer } from '../../src/store/ownComputer';
import { fetchLater } from '../../src/games/learning';
import { findTable } from '../../src/web/ownComputer/tables';
import { GAMES } from '../../src/ui/games';

const mockSeries: { request: SeriesRequest; tell: (message: any) => void; stop: jest.Mock }[] = [];
const mockPrograms: { request: SittingRequest; stop: jest.Mock }[] = [];
/** What the pasted programs answer */
let mockAnswer: (turn: OpenTurn) => unknown = () => 0;
jest.mock('../../src/bots/sandbox/host', () => ({
  countLanes: () => 2,
  startSeries: (request: any, tell: any) => {
    const stop = jest.fn();
    mockSeries.push({ request, tell, stop });
    return { stop };
  },
  seatPrograms: (request: any) => {
    const stop = jest.fn();
    mockPrograms.push({ request, stop });
    return { stop, ask: async (_: number, turn: OpenTurn) => mockAnswer(turn) };
  },
}));
const latest = () => mockSeries[mockSeries.length - 1];
const tell = (...messages: unknown[]) => act(() => messages.forEach(m => latest().tell(m)));

/** One whole game as the sandbox tells of it */
function playGame(gameNumber: number, end: Partial<TableReport> = {}, mistake: unknown = null) {
  const { gameId, sitters, board } = latest().request;
  const referee = new Referee(findOpenGame(gameId, board)!, sitters.length, createRandom(1));
  const start = referee.state;
  const moves = Array.from({ length: 4 }, () => {
    referee.playComputer(referee.toAct!, 'easy', 5);
    return referee.last;
  });
  const report = { winner: null, foul: null, reason: '吃光對手', steps: 4, ...end };
  tell(
    { type: 'begin', gameNumber, start },
    { type: 'moves', gameNumber, moves },
    { type: 'game', gameNumber, report, mistake }
  );
}
const rate = (place: number) => screen.getByTestId(`rate-${place}`).props.accessibilityLabel;
const own = (what: Partial<OwnComputer> = {}): OwnComputer => ({
  isProgram: false,
  brain: 'hard',
  code: 'function play() {}',
  characters: {},
  ...what,
});
const begin = () => fireEvent.press(screen.getByText('開打'));
const change = (label: string, value: string) =>
  fireEvent(screen.getByLabelText(label), 'change', { target: { value } });

async function open(kept?: object) {
  mockSeries.length = 0;
  mockPrograms.length = 0;
  if (kept) {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(kept));
  }
  useOwnComputer.setState({ ...useOwnComputer.getInitialState() });
  const Screen = OwnComputerScreen!;
  const view = render(<Screen onHome={() => {}} />);
  await act(async () => {});
  return view;
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

it('should count who wins, and let anybody look at any game', async () => {
  await open();
  change('打幾局', '30');
  change('座位2', 'own');
  begin();
  expect(latest().request).toMatchObject({
    gameId: 'three-kingdoms',
    sitters: [
      { habits: { level: 'hard', character: {} } },
      { habits: { level: 'hard', character: {} } },
      'normal',
    ],
    games: 30,
  });
  // In the second game everybody sits one seat further
  playGame(0, { winner: 1 });
  playGame(1, { winner: 1 });
  playGame(2);
  expect(screen.getByText('打完 3／30 局，和 1 局')).toBeTruthy();
  expect([0, 1, 2].map(rate)).toEqual([
    '自訂一，贏 1 局，33%',
    '自訂二，贏 1 局，33%',
    '普通，贏 0 局，0%',
  ]);

  expect(screen.getByText('0／4 步')).toBeTruthy();
  fireEvent(screen.getByLabelText('第 2 場，自訂一贏'), 'click');
  expect(screen.getByLabelText('第 2 場，自訂一贏').props['aria-pressed']).toBe(true);
  act(() => jest.advanceTimersByTime(850));
  expect(screen.getByText('1／4 步')).toBeTruthy();
  fireEvent(screen.getByLabelText('第幾步'), 'change', { target: { value: '4' } });
  expect(screen.getByText('　自訂一贏：吃光對手', { exact: false })).toBeTruthy();
  // Somebody chose it, so it stays
  act(() => jest.advanceTimersByTime(20000));
  expect(screen.getByLabelText('第 2 場，自訂一贏').props['aria-pressed']).toBe(true);
});

it('should show one game after the other, also while they are played', async () => {
  await open();
  begin();
  const { gameId, sitters } = latest().request;
  const referee = new Referee(findOpenGame(gameId)!, sitters.length, createRandom(1));
  tell({ type: 'begin', gameNumber: 0, start: referee.state });
  expect(screen.getByLabelText('第 1 場，進行中')).toBeTruthy();
  referee.playComputer(referee.toAct!, 'easy', 5);
  tell({ type: 'moves', gameNumber: 0, moves: [referee.last] });
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(900));
  expect(screen.getByText('1／1 步')).toBeTruthy();
  const report = { winner: 0, foul: null, reason: '', steps: 1 };
  tell({ type: 'game', gameNumber: 0, report, mistake: null });
  playGame(1, { winner: 0 });
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(2000));
  expect(screen.getByLabelText('第 2 場，普通二贏').props['aria-pressed']).toBe(true);
});

it('should stop and forget the count when something else is chosen', async () => {
  await open();
  begin();
  playGame(0, { winner: 0 });
  tell({ type: 'begin', gameNumber: 1, start: null });
  const { stop } = latest();
  fireEvent.press(screen.getByText('停止'));
  expect(stop).toHaveBeenCalled();
  expect(screen.getByLabelText('第 2 場，沒打完')).toBeTruthy();
  expect(rate(0)).toBe('自訂，贏 1 局，100%');
  fireEvent.press(screen.getByText('兩人'));
  expect(screen.queryByTestId('rate-0')).toBeNull();
  begin();
  expect(latest().request).toMatchObject({
    gameId: 'classic',
    sitters: [{ habits: {} }, 'normal'],
  });
  const { stop: stopLater } = latest();
  screen.unmount();
  expect(stopLater).toHaveBeenCalled();
});

it('should show the first mistake', async () => {
  await open({
    isProgram: true,
    code: 'function play() {}',
    gameId: 'three-checkers',
    board: 'six',
  });
  begin();
  expect(latest().request).toMatchObject({
    sitters: [{ code: 'function play() {}' }, 'normal', 'normal'],
    board: 'six',
  });
  playGame(0, { foul: 0 }, { message: '壞了', line: 4, turn: null });
  playGame(1, { foul: 1 }, { message: '壞了', line: 7, turn: null });
  tell({ type: 'done' });
  expect(screen.getByText('第 4 行：壞了')).toBeTruthy();
  expect(screen.getByLabelText('第 1 場，出錯')).toBeTruthy();
  expect(screen.getByText('複製錯誤，請 AI 修')).toBeTruthy();
});

it('should make every one of them by itself', async () => {
  await open();
  // With one there is nothing to choose between
  expect(screen.queryByLabelText('正在調')).toBeNull();
  change('座位3', 'own');
  change('座位2', 'own');
  const isMaking = (name: string) =>
    screen.getByRole('radio', { name }).props.accessibilityState.checked;
  // The latest is the next to be made
  expect(isMaking('自訂二')).toBe(true);
  fireEvent.press(screen.getByText('簡單', { exact: true }));
  change('愛吃子', '10');
  fireEvent.press(screen.getByRole('radio', { name: '自訂三' }));
  expect(screen.getByLabelText('愛吃子').props.value).toBe(5);
  fireEvent.press(screen.getByText('寫程式'));
  change('程式碼', 'function play() { return 1 }');
  begin();
  expect(latest().request.sitters).toEqual([
    { habits: { level: 'hard', character: {} } },
    { habits: { level: 'easy', character: expect.objectContaining({ greed: 10 }) } },
    { code: 'function play() { return 1 }' },
  ]);

  // In the second game the third sits where the second did: the mistake is shown with whose it is
  fireEvent.press(screen.getByRole('radio', { name: '自訂一' }));
  playGame(0, { winner: 0 });
  playGame(1, { foul: 0 }, { message: '壞了', line: 1, turn: null });
  expect(isMaking('自訂三')).toBe(true);
  expect(screen.getByText('第 1 行：壞了')).toBeTruthy();
  fireEvent.press(screen.getByRole('radio', { name: '自訂二' }));
  expect(screen.queryByText('第 1 行：壞了')).toBeNull();
  expect(screen.getByLabelText('愛吃子').props.value).toBe(10);

  // Nobody of one's own, nothing to make
  ['座位1', '座位2', '座位3'].forEach(seat => change(seat, 'easy'));
  expect(screen.queryByText('自訂的')).toBeNull();
  begin();
  expect(latest().request.sitters).toEqual(['easy', 'easy', 'easy']);
});

describe('With a master at the table', () => {
  const kept = {
    gameId: 'three-reversi',
    players: 2,
    sitters: ['master', 'normal', 'normal'],
  };

  it('should still be there the next time, and need nothing on a phone', async () => {
    await open(kept);
    expect(screen.getByLabelText('座位1').props.value).toBe('master');
    begin();
    expect(latest().request).toMatchObject({ sitters: ['master', 'normal'] });
    expect(latest().request).not.toHaveProperty('learned');
  });

  it('should wait for what it learned and hand that over, or say that there is no connection', async () => {
    let answer: (all: object | null) => void = () => {};
    fetchLater(
      'three-reversi',
      () =>
        new Promise((resolve, reject) => {
          answer = all => (all ? resolve(all) : reject(new Error('no connection')));
        }),
      () => {}
    );
    await open(kept);
    begin();
    expect(mockSeries).toHaveLength(0);
    await act(async () => answer(null));
    expect(mockSeries).toHaveLength(0);
    expect(screen.getByRole('alert')).toBeTruthy();

    // Stopped before it came: nothing begins behind anybody's back
    begin();
    fireEvent.press(screen.getByText('停止'));
    await act(async () => answer({ LEARNED: 1 }));
    expect(mockSeries).toHaveLength(0);

    begin();
    expect(latest().request.learned).toEqual({ gameId: 'three-reversi', all: { LEARNED: 1 } });
  });
});

it('should not start without a program, and say when the sandbox did not open', async () => {
  await open({ isProgram: true, code: ' ' });
  begin();
  expect(mockSeries).toHaveLength(0);
  expect(screen.getByText('先貼上程式，或選一個範例')).toBeTruthy();
  fireEvent.press(screen.getByText('調個性'));
  begin();
  tell({ type: 'unreachable' });
  expect(mockSeries).toHaveLength(1);
  expect(screen.getByText('沒開起來，請連上網路再試')).toBeTruthy();
});

it('should take back a number of games that cannot be', async () => {
  await open();
  const field = () => screen.getByLabelText('打幾局');
  change('打幾局', '');
  expect(useOwnComputer.getState().games).toBe(100);
  fireEvent(field(), 'blur');
  expect(field().props.value).toBe('100');
  change('打幾局', '5000');
  fireEvent(field(), 'blur');
  expect(useOwnComputer.getState().games).toBe(1000);
});

describe('against the person', () => {
  /** Lets a computer play for the person until the game is over */
  const finish = async (homeId: string) => {
    const isOver = () => findRoomGame(homeId)!.look()!.isEnded;
    for (let i = 0; i < 1500 && !isOver(); i++) {
      act(() => {
        const { match, seats } = useGameStore.getState();
        if (homeId === 'dark-chess') {
          if (seats[match!.currentPlayerIndex] !== 'you') return;
          const action = chooseComputerAction(match!, 'normal');
          useGameStore.getState().playFor(match!.currentPlayerIndex, action);
          return;
        }
        const { play } = useBoardGames.getState().apart!;
        const game = findGame(homeId)!;
        const you = play.seats.indexOf('you');
        if (!game.engine.playersToAct(play.state).includes(you)) return;
        const action = game.chooseAction(game.engine.viewFor(play.state, you), you, 'easy', {
          random: Math.random,
          isPastDeadline: () => false,
          recent: [],
        });
        useBoardGames.getState().act(homeId, you, action);
      });
      await act(async () => {
        jest.advanceTimersByTime(8000);
      });
    }
    expect(isOver()).toBe(true);
  };

  it.each([
    ['dark-chess', false],
    ['three-reversi', true],
    ['three-luzhanqi', true],
    ['tan-qi', false],
  ] as const)('should play %s to its end and once more', async (gameId, isProgram) => {
    await open({ gameId, joins: true, sitters: ['own', 'easy', 'own'], isProgram, brain: 'easy' });
    mockAnswer = turn => Math.floor(Math.random() * turn.moves.length);
    fireEvent.press(screen.getByText('開始下'));
    const online = () => useOnlineStore.getState();
    expect(online().stage).toBe('playing');
    // The computers of the app play by themselves on the screen of the game, which is not here
    const seats = () => findRoomGame(gameId)!.look()!.players;
    expect([...seats()].sort()).toEqual(['easy', 'guest', 'you']);
    const easy = () => seats().indexOf('easy');
    const interval = setInterval(() => {
      if (gameId === 'dark-chess') useGameStore.getState().playComputerTurn();
      else useBoardGames.getState().playComputerTurn(gameId);
    }, 1000);
    expect(easy()).toBeGreaterThanOrEqual(0);
    await finish(gameId);
    expect(useScores.getState().room).toHaveLength(3);
    act(() => online().again());
    expect(findRoomGame(gameId)!.look()).toMatchObject({ turn: 0, isEnded: false });
    expect(mockPrograms).toHaveLength(isProgram ? 2 : 0);
    clearInterval(interval);
    act(() => online().leave());
    expect(findRoomGame(gameId)!.look()).toBeNull();
    if (isProgram) expect(mockPrograms[1].stop).toHaveBeenCalled();
  });

  it('should let each opponent play its own way, wherever they sit', async () => {
    const [first, second] = [
      own({ isProgram: true, code: 'A' }),
      own({ isProgram: true, code: 'B' }),
    ];
    await open({
      gameId: 'tan-qi',
      joins: true,
      sitters: ['own', 'own', 'easy'],
      owns: [first, second],
    });
    fireEvent.press(screen.getByText('開始下'));
    const { phones } = useOnlineStore.getState();
    const { request } = mockPrograms[0];
    expect(request.programs.map(({ seat, code }) => [phones[seat], code]).sort()).toEqual([
      [1, 'A'],
      [2, 'B'],
    ]);
    act(() => useOnlineStore.getState().leave());
  });

  it('should go back to the program when it cannot go on', async () => {
    await open({ gameId: 'three-reversi', players: 2, joins: true, isProgram: true });
    mockAnswer = () => ({ place: 99 });
    fireEvent.press(screen.getByText('開始下'));
    for (let i = 0; i < 3 && useOnlineStore.getState().stage === 'playing'; i++) {
      await act(async () => {
        const { apart, act: play } = useBoardGames.getState();
        const you = apart!.play.seats.indexOf('you');
        const [action] = findGame('three-reversi')!.engine.legalActions(apart!.play.state, you);
        if (action) play('three-reversi', you, action);
        jest.advanceTimersByTime(3000);
      });
    }
    expect(useOnlineStore.getState().stage).toBe('lobby');
    expect(screen.getByText('不能這樣走：place 99')).toBeTruthy();
  });
});

it('should have a table for every game on the home screen, and keep what was chosen', async () => {
  for (const { id, name } of GAMES) {
    for (const players of [2, 3] as const) {
      const { homeId, game: open } = findTable(id, players, null);
      expect(homeId).toBe(id);
      expect(open.playerCounts).toContain(players);
      if (id !== 'dark-chess') expect(open.name).toBe(name);
    }
  }
  expect(findTable('gone', 3, 'huge').game.id).toBe('three-kingdoms');
  expect(findTable('three-checkers', 3, 'huge').board).toBe('small');

  await open({
    gameId: 'tan-qi',
    characters: { 'tan-qi': { greed: 9, care: 1 }, classic: { care: 99 } },
  });
  expect(useOwnComputer.getState().gameId).toBe('tan-qi');
  // What was kept when all places shared one belongs to each of them
  const before = { 'tan-qi': { greed: 9, care: 1, chase: 5 } };
  expect(useOwnComputer.getState().owns.map(({ characters }) => characters)).toEqual([
    before,
    before,
    before,
  ]);
  act(() => useOwnComputer.getState().setTrait(1, 'tan-qi', 'care', 0));
  const [key, text] = (AsyncStorage.setItem as jest.Mock).mock.calls.slice(-1)[0];
  expect(key).toBe('@tricrown:own-computer');
  const after = { 'tan-qi': { greed: 10, care: 0, chase: 5 } };
  const kept = JSON.parse(text).owns.map(({ characters }: OwnComputer) => characters);
  expect(kept).toEqual([before, after, before]);
});

it('should not be offered on a phone, where there is nothing to lock a program in', async () => {
  render(<App />);
  expect(await screen.findByLabelText('設定')).toBeTruthy();
  expect(screen.queryByText('自訂電腦')).toBeNull();
});
