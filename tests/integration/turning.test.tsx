/**
 * Only 彈棋 turns with the phone; everything else stays upright
 */

import React from 'react';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, Platform, StyleSheet } from 'react-native';
import App from '../../App';
import { useGameStore } from '../../src/store/gameStore';

const { lockAsync, unlockAsync, OrientationLock } = ScreenOrientation as unknown as {
  lockAsync: jest.Mock;
  unlockAsync: jest.Mock;
  OrientationLock: typeof ScreenOrientation.OrientationLock;
};
const setVisibility = NavigationBar.setVisibilityAsync as jest.Mock;

const UPRIGHT = { width: 393, height: 821, scale: 3, fontScale: 1 };
const LOW = { width: 845, height: 393, scale: 3, fontScale: 1 };
const turn = (window: typeof UPRIGHT) => act(() => Dimensions.set({ window, screen: window }));
const layoutOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.replaceProperty(Platform, 'OS', 'android');
  act(() => useGameStore.setState({ introducedModeIds: ['tan-qi', 'three-kingdoms'] }));
});
afterEach(() => {
  turn(UPRIGHT);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function begin(name: string) {
  turn(UPRIGHT);
  render(<App />);
  await act(async () => {});
  fireEvent.press(screen.getByText(name));
  fireEvent.press(screen.getByText('開始'));
}

it('should let the phone be turned only while 彈棋 is played', async () => {
  await begin('彈棋');
  expect(unlockAsync).toHaveBeenCalledTimes(1);
  expect(lockAsync).not.toHaveBeenCalled();
  expect(setVisibility).not.toHaveBeenCalled();

  turn(LOW);
  expect(setVisibility).toHaveBeenLastCalledWith('hidden');
  turn(UPRIGHT);
  expect(setVisibility).toHaveBeenLastCalledWith('visible');
  turn(LOW);
  fireEvent.press(screen.getByLabelText('選單'));
  expect(lockAsync).toHaveBeenCalledWith(OrientationLock.PORTRAIT_UP);
  expect(setVisibility).toHaveBeenLastCalledWith('visible');
});

it('should leave the other games upright', async () => {
  await begin('暗棋');
  turn(LOW);
  expect(unlockAsync).not.toHaveBeenCalled();
  expect(setVisibility).not.toHaveBeenCalled();
});

it('should keep the pieces that were chosen, and begin with them', async () => {
  await begin('彈棋');
  const kinds = () =>
    [0, 1, 2, 3, 4].map(i => screen.getByTestId(`member-${i}`).props.accessibilityLabel).sort();
  fireEvent.press(screen.getByText('換一組'));
  const chosen = kinds();
  turn(LOW);
  expect(layoutOf('tray').flexDirection).toBe('column');
  expect(kinds()).toEqual(chosen);
  fireEvent.press(screen.getByText('開戰'));
  // Both computers line up, one after the other
  for (let i = 0; i < 4; i++) act(() => jest.advanceTimersByTime(1500));
  expect(screen.getByTestId('arena-board')).toBeTruthy();
  turn(UPRIGHT);
  expect(screen.getByTestId('arena-board')).toBeTruthy();
});
