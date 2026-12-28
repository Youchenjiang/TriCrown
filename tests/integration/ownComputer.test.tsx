/**
 * The page for a computer of one's own, which only the web version has. The sandbox needs a
 * browser, so here a stand-in tells what happened in it.
 */

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import type { SeriesRequest } from '../../src/bots/sandbox/messages';
import { OwnComputerScreen } from '../../src/screens/OwnComputerScreen.web';
import { useOwnComputer } from '../../src/store/ownComputer';
import { findTable } from '../../src/web/ownComputer/tables';
import { GAMES } from '../../src/ui/games';

const mockSeries: { request: SeriesRequest; tell: (message: any) => void; stop: jest.Mock }[] = [];
jest.mock('../../src/bots/sandbox/host', () => ({
  countLanes: () => 2,
  startSeries: (request: any, tell: any) => {
    const stop = jest.fn();
    mockSeries.push({ request, tell, stop });
    return { stop };
  },
}));
const latest = () => mockSeries[mockSeries.length - 1];
const game = (outcome: string, mistake: unknown = null) => ({
  type: 'game',
  report: { seat: 0, outcome, winner: null, reason: '', steps: 9 },
  mistake,
});
const tell = (...messages: unknown[]) => act(() => messages.forEach(m => latest().tell(m)));
const rate = (level: string) => screen.getByTestId(`rate-${level}`).props.accessibilityLabel;

async function open(kept?: object) {
  mockSeries.length = 0;
  if (kept) {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(kept));
  }
  useOwnComputer.setState({ ...useOwnComputer.getInitialState() });
  const Screen = OwnComputerScreen!;
  const view = render(<Screen onHome={() => {}} />);
  await act(async () => {});
  return view;
}

it('should play each level in turn and count', async () => {
  await open();
  fireEvent.press(screen.getByText('開打 100 局'));
  expect(latest().request).toMatchObject({ gameId: 'three-kingdoms', players: 3, level: 'easy' });
  expect(latest().request.character).toEqual({});
  tell(game('win'), game('win'), game('draw'), game('loss'));
  expect(rate('easy')).toBe('簡單，4 局贏 2，和 1');
  expect(screen.getByText('停止（簡單 4／100）')).toBeTruthy();
  tell({ type: 'done' });
  expect(latest().request.level).toBe('normal');
  tell({ type: 'done' });
  expect(latest().request.level).toBe('hard');
  tell({ type: 'done' });
  expect(mockSeries).toHaveLength(3);
  expect(screen.getByText('開打 100 局')).toBeTruthy();
});

it('should stop and forget the count when something else is chosen', async () => {
  await open();
  fireEvent.press(screen.getByText('開打 100 局'));
  tell(game('win'));
  const { stop } = latest();
  fireEvent.press(screen.getByText('兩人'));
  expect(stop).toHaveBeenCalled();
  expect(rate('easy')).toContain('還沒打');
  fireEvent.press(screen.getByText('開打 100 局'));
  expect(latest().request).toMatchObject({ gameId: 'classic', players: 2 });
  const { stop: stopLater } = latest();
  screen.unmount();
  expect(stopLater).toHaveBeenCalled();
});

it('should show the first mistake and not go on with a broken program', async () => {
  await open({
    isProgram: true,
    code: 'function play() {}',
    gameId: 'three-checkers',
    board: 'six',
  });
  fireEvent.press(screen.getByText('開打 100 局'));
  expect(latest().request).toMatchObject({ code: 'function play() {}', board: 'six' });
  expect(latest().request.character).toBeUndefined();
  const foul = (line: number) => game('foul', { message: '壞了', line, turn: null });
  tell(foul(4), foul(7), foul(8), { type: 'done' });
  expect(mockSeries).toHaveLength(1);
  expect(screen.getByText('第 4 行：壞了')).toBeTruthy();
  expect(screen.getByText('複製錯誤，請 AI 修')).toBeTruthy();
});

it('should not start without a program, and say when the sandbox did not open', async () => {
  await open({ isProgram: true, code: ' ' });
  fireEvent.press(screen.getByText('開打 100 局'));
  expect(mockSeries).toHaveLength(0);
  expect(screen.getByText('先貼上程式，或選一個範例')).toBeTruthy();
  fireEvent.press(screen.getByText('調個性'));
  fireEvent.press(screen.getByText('開打 100 局'));
  tell({ type: 'unreachable' });
  expect(mockSeries).toHaveLength(1);
  expect(screen.getByText('沒開起來，請連上網路再試')).toBeTruthy();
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

  await open({ gameId: 'tan-qi', characters: { 'tan-qi': { greed: 9 }, classic: { care: 99 } } });
  expect(useOwnComputer.getState()).toMatchObject({
    gameId: 'tan-qi',
    characters: { 'tan-qi': { greed: 9 } },
  });
  expect(useOwnComputer.getState().characters.classic).toBeUndefined();
  act(() => useOwnComputer.getState().setTrait('tan-qi', 'care', 0));
  const [key, text] = (AsyncStorage.setItem as jest.Mock).mock.calls.slice(-1)[0];
  expect(key).toBe('@tricrown:own-computer');
  expect(JSON.parse(text).characters['tan-qi']).toEqual({ greed: 9, care: 0 });
});

it('should not be offered on a phone, where there is nothing to lock a program in', async () => {
  render(<App />);
  expect(await screen.findByLabelText('設定')).toBeTruthy();
  expect(screen.queryByText('自訂電腦')).toBeNull();
});
