/**
 * How a game ends: another scene, sound and buzz for whoever won, seen from this phone, and how
 * everybody stands when they play again
 */

import React from 'react';
import { AccessibilityInfo, Vibration } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import { EndingScene } from '../../src/components/EndingScene';
import { BOARD_GAMES, findGame } from '../../src/games';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { useOnlineStore } from '../../src/store/onlineStore';
import { useScores } from '../../src/store/scoreStore';
import type { Player } from '../../src/store/seats';
import { EndingKind, endingOf } from '../../src/ui/endings';
import { getPlayerNames } from '../../src/ui/labels';
import { playSound } from '../../src/ui/sounds';
import { lastCapture } from '../helpers/lastCapture';
import type { State } from '../helpers/secretGame';

jest.mock('../../src/games', () => {
  const { secretGame } = jest.requireActual('../helpers/secretGame');
  const actual = jest.requireActual('../../src/games');
  const games = [...actual.BOARD_GAMES, secretGame];
  return { BOARD_GAMES: games, findGame: (id: string) => games.find(({ id: i }) => i === id) };
});
jest.mock('../../src/ui/sounds', () => ({ playSound: jest.fn(), prepareSounds: jest.fn() }));
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const pressIcon = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const press = (text: string) => fireEvent.press(screen.getByText(text));
const buzz = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  useScores.setState({ own: null, room: null });
  useBoardGames.setState({ others: {}, plays: {}, apart: null, pastPlays: [], records: {} });
  useGameStore.setState({
    sounds: true,
    vibrates: true,
    introducedModeIds: ['secrets'],
    match: null,
  });
});
afterEach(() => jest.useRealTimers());

const CASES: [EndingKind, Player[], number | null, string, string][] = [
  ['own', ['you', 'normal', 'easy'], 0, '你贏了！', 'win'],
  ['friend', ['you', 'friend', 'easy'], 1, '玩家二贏了！', 'party'],
  ['computer', ['you', 'normal', 'easy'], 1, '電腦一贏了！', 'lose'],
  ['computer', ['guest', 'you', 'easy'], 2, '電腦贏了！', 'lose'],
  ['rival', ['guest', 'you', 'guest'], 0, '對手二贏了！', 'rival'],
  ['own', ['guest', 'you'], 1, '你贏了！', 'win'],
  ['draw', ['you', 'guest', 'easy'], null, '和棋', 'draw'],
];
it.each(CASES)('should be %s for %j when %j wins', (kind, seats, winner, title, sound) => {
  const ending = endingOf(seats, getPlayerNames(seats), winner, ['red', null, 'black']);
  expect(ending).toMatchObject({ kind, title });
  // Everybody has a colour of their own
  expect(new Set(ending.sides.map(({ color }) => color)).size).toBe(seats.length);
  const onDone = jest.fn();
  render(<EndingScene ending={ending} onDone={onDone} />);
  expect(playSound).not.toHaveBeenCalled(); // Not before the winner lands
  wait(700);
  expect(playSound).toHaveBeenCalledTimes(1);
  expect(playSound).toHaveBeenCalledWith(sound);
  expect(buzz).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('button', { name: title }));
  expect(onDone).toHaveBeenCalled();
});

it('should be silent and still for whoever wants that, and go on by itself', async () => {
  useGameStore.setState({ sounds: false, vibrates: false });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValueOnce(true);
  const onDone = jest.fn();
  const ending = endingOf(['you', 'easy'], ['你', '電腦'], 0, ['red', 'black']);
  render(<EndingScene ending={ending} onDone={onDone} />);
  await act(async () => {});
  wait(1000);
  expect(onDone).not.toHaveBeenCalled();
  wait(700);
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(playSound).not.toHaveBeenCalled();
  expect(buzz).not.toHaveBeenCalled();
});

describe('At the table', () => {
  const play = () => useBoardGames.getState().plays.secrets;
  async function open() {
    render(<App />);
    await act(async () => {});
    act(() => useBoardGames.setState({ others: { secrets: ['normal', 'empty'] } }));
    press('猜數');
    press('開始');
  }
  /** Decided by one more action, with these numbers hidden */
  const finish = (guess: number) => {
    const state: State = { numbers: [1, 2], out: [false, false], turn: 0, left: 1 };
    act(() => useBoardGames.setState({ plays: { secrets: { ...play(), state } } }));
    act(() => useBoardGames.getState().act('secrets', 0, { guess, at: 1 }));
    wait(1150);
  };

  it('should tell the score once, also when the phone is passed on', async () => {
    act(() => useBoardGames.setState({ others: { secrets: ['friend', 'empty'] } }));
    render(<App />);
    await act(async () => {});
    act(() => useBoardGames.setState({ others: { secrets: ['friend', 'empty'] } }));
    const tallies = [
      { wins: 1, losses: 0, draws: 0 },
      { wins: 0, losses: 1, draws: 0 },
    ];
    useScores.setState({ own: { key: 'secrets|you|friend', tallies, at: Date.now() } });
    press('猜數');
    press('開始');
    wait(10);
    expect(screen.queryByTestId('round-banner')).toBeNull(); // Nobody holds the phone yet
    press('看棋盤');
    expect(screen.getByText('第 2 局')).toBeTruthy();
    wait(3000);
    fireEvent.press(screen.getByTestId(JSON.stringify({ hide: 1 })));
    wait(1500);
    press('看棋盤');
    wait(300);
    expect(screen.queryByTestId('round-banner')).toBeNull();
  });

  it('should act out the end, then show the result, and the score from the second game on', async () => {
    await open();
    expect(screen.queryByTestId('round-banner')).toBeNull();
    finish(2);
    expect(screen.getByTestId('ending-own')).toBeTruthy();
    expect(screen.queryByText('再來一局')).toBeNull();
    wait(3100);
    expect(screen.queryByTestId('ending-own')).toBeNull();
    expect(screen.getByText('你贏了！')).toBeTruthy();
    expect(screen.queryByTestId('score-0')).toBeNull();

    press('回顧');
    press('再來一局');
    expect(screen.getByText('第 2 局')).toBeTruthy();
    expect(screen.getByText('1 勝 0 敗')).toBeTruthy();
    expect(screen.getByText('0 勝 1 敗')).toBeTruthy();
    expect(screen.getByLabelText(/你.*1 勝 0 敗/)).toBeTruthy();
    wait(3000);
    expect(screen.queryByTestId('round-banner')).toBeNull();
    expect(screen.getByLabelText(/你.*1 勝 0 敗/)).toBeTruthy(); // Stays on the cards

    finish(1); // Wrong, and the last action
    fireEvent.press(screen.getByTestId('ending-draw'));
    expect(screen.getByTestId('score-0').props.children).toBe('1 勝 0 敗 1 和');
    expect(screen.getByTestId('score-1').props.children).toBe('0 勝 1 敗 1 和');

    // The computers and the clock go on beneath it
    press('再來一局');
    expect(screen.getByText('第 3 局')).toBeTruthy();
    wait(1000);
    expect(screen.getByText('第 3 局')).toBeTruthy();
    wait(1700);
    expect(screen.queryByText('第 3 局')).toBeNull();

    // Somebody else at the table
    pressIcon('選單');
    act(() => useBoardGames.setState({ others: { secrets: ['easy', 'empty'] } }));
    press('猜數');
    press('新的一局');
    press('重新開始');
    expect(play().seats).toEqual(['you', 'easy']);
    expect(screen.queryByTestId('round-banner')).toBeNull();
  });
});

describe('The first game at a table', () => {
  const noBanner = () => expect(screen.queryByTestId('round-banner')).toBeNull();
  /** Until the result is up, look all the time whether something covers the board */
  function watchTheEnd() {
    for (let i = 0; i < 120 && !screen.queryByText('再來一局'); i++) {
      noBanner();
      wait(100);
    }
    noBanner();
    expect(screen.getByText('再來一局')).toBeTruthy();
  }
  function expectSecondGame() {
    press('再來一局');
    wait(10);
    expect(screen.getByText('第 2 局')).toBeTruthy();
    wait(3000);
    noBanner();
  }
  const everyGame = BOARD_GAMES.map(({ id, name }) => [name, id]);

  /** What decides a whole game among easy computers */
  function playThrough(id: string, state: unknown) {
    const { engine, chooseAction } = findGame(id)!;
    let seed = 4;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const options = { random, isPastDeadline: () => true, recent: [] };
    for (let i = 0; i < 3000; i++) {
      const [player] = engine.playersToAct(state);
      const action = chooseAction(engine.viewFor(state, player), player, 'easy', options);
      const next = engine.apply(state, player, action);
      if (engine.result(next)) return { state, player, action };
      state = next;
    }
    throw new Error('No end');
  }

  it.each(everyGame)(
    'should not tell a score over the board at the end of %s',
    async (name, id) => {
      useGameStore.setState({ introducedModeIds: [id] });
      render(<App />);
      await act(async () => {});
      act(() => useBoardGames.setState({ others: { [id]: ['easy', 'easy'] } }));
      press(name);
      press('開始');
      wait(10);
      noBanner();
      const play = useBoardGames.getState().plays[id];
      const { state, player, action } = playThrough(id, play.state);
      const steps = [{ player, action, before: state }];
      act(() => useBoardGames.setState({ plays: { [id]: { ...play, state, steps } } }));
      act(() => useBoardGames.getState().act(id, player, action));
      expect(useScores.getState().own).not.toBeNull();
      watchTheEnd();
      expectSecondGame();
    }
  );

  it('should not do so in 暗棋 either', async () => {
    useGameStore.setState({ others: ['easy', 'empty'], introducedModeIds: ['classic'] });
    render(<App />);
    await act(async () => {});
    press('暗棋');
    press('開始');
    wait(10);
    act(() => useGameStore.setState({ match: lastCapture() }));
    act(() => useGameStore.getState().capturePiece(0, 1));
    expect(useScores.getState().own).not.toBeNull();
    watchTheEnd();
    expectSecondGame();
  });

  it('should not do so in a room, where another phone counts', async () => {
    render(<App />);
    await act(async () => {});
    const room = (state: object) => act(() => useOnlineStore.setState(state));
    const begin = () => act(() => useBoardGames.getState().startApart('secrets', ['you', 'guest']));
    begin();
    room({ stage: 'playing', gameId: 'secrets', seats: ['here', 'here'], isHost: true });
    wait(10);
    const { apart } = useBoardGames.getState();
    const state: State = { numbers: [1, 2], out: [false, false], turn: 0, left: 5 };
    act(() => useBoardGames.setState({ apart: { ...apart!, play: { ...apart!.play, state } } }));
    const tallies = [
      { wins: 1, losses: 0, draws: 0 },
      { wins: 0, losses: 1, draws: 0 },
    ];
    act(() => {
      useBoardGames.getState().act('secrets', 0, { guess: 2, at: 1 });
      useScores.getState().setRoom(tallies);
    });
    watchTheEnd();
    begin();
    expect(screen.getByText('第 2 局')).toBeTruthy();
    room({ stage: 'lobby', gameId: null, seats: [] });
  });
});
