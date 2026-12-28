/**
 * A shot in 彈棋 that follows an undo is seen and heard like any other, and the computers wait
 * for it
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import game from '../../src/games/tan-qi';
import type { State } from '../../src/games/tan-qi/engine';
import type { Seat } from '../../src/store/seats';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { playSound } from '../../src/ui/sounds';

jest.mock('../../src/ui/sounds', () => ({ playSound: jest.fn(), prepareSounds: jest.fn() }));

const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const press = (text: string) => fireEvent.press(screen.getByText(text));
const undo = () => fireEvent.press(screen.getByRole('button', { name: '悔棋' }));
const { engine } = game;
const showingOf = game.showingOf!;
const store = () => useBoardGames.getState();
const steps = () => store().plays['tan-qi'].steps.length;
const isOnItsWay = () => screen.queryAllByTestId(/^piece-/).length === 0;
const now = () => store().plays['tan-qi'].state as State;

/** The next player shoots at somebody, and it is watched to its end */
function shootAndWatch(): string[] {
  const [player] = engine.playersToAct(now());
  const hits = engine
    .legalActions(now(), player)
    .find(action => showingOf(now(), player, action, true).sounds.length > 0);
  jest.mocked(playSound).mockClear();
  const count = steps();
  act(() => store().act('tan-qi', player, hits));
  expect(steps()).toBe(count + 1);
  expect(isOnItsWay()).toBe(true);
  // Until then nobody can undo, and no computer goes on
  while (isOnItsWay()) wait(20);
  expect(steps()).toBe(count + 1);
  return jest.mocked(playSound).mock.calls.map(([sound]) => sound);
}

async function begin(others: Seat[]) {
  render(<App />);
  await act(async () => {});
  act(() => useBoardGames.setState({ others: { 'tan-qi': others }, plays: {} }));
  press('彈棋');
  press('開始');
  act(() => {
    for (let player = 0; player < 3; player++) {
      store().act('tan-qi', player, engine.legalActions(now(), player)[0]);
    }
  });
  wait(1000);
}

beforeEach(() => {
  jest.useFakeTimers();
  useGameStore.setState({ introducedModeIds: ['tan-qi'], playbackSpeed: 1, sounds: true });
});
afterEach(() => jest.useRealTimers());

it('should show our shot again when it is taken back before the computers answer', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0); // The person starts
  await begin(['easy', 'easy']);
  const heard = shootAndWatch();
  expect(heard.length).toBeGreaterThan(0);
  undo();
  expect(steps()).toBe(3);
  expect(isOnItsWay()).toBe(false);
  expect(shootAndWatch()).toEqual(heard);

  // Now both computers answer first
  for (let i = 0; i < 600 && steps() < 6; i++) wait(50);
  while (isOnItsWay()) wait(20);
  expect(steps()).toBe(6);
  undo();
  expect(steps()).toBe(3);
  expect(shootAndWatch()).toEqual(heard);
  jest.restoreAllMocks();
});

it('should show every shot again after several undos in a row', async () => {
  await begin(['friend', 'friend']);
  for (let i = 0; i < 4; i++) shootAndWatch();
  for (let left = 6; left >= 4; left--) {
    undo();
    expect(steps()).toBe(left);
  }
  expect(steps()).toBe(4);
  expect(isOnItsWay()).toBe(false);
  for (let i = 0; i < 3; i++) expect(shootAndWatch().length).toBeGreaterThan(0);
});
