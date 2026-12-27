/**
 * @jest-environment jsdom
 */
/// <reference lib="dom" />

import React from 'react';
import { act, render } from '@testing-library/react-native';
import { KeepAwake } from '../../../src/components/KeepAwake.web';

const release = jest.fn(() => Promise.resolve());
const giveScreen = (request?: jest.Mock) =>
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: request && { request },
  });

beforeEach(() => jest.clearAllMocks());

it('should keep the screen on while it is shown, also after a look at something else', async () => {
  const request = jest.fn(() => Promise.resolve({ release }));
  giveScreen(request);
  const { unmount } = render(<KeepAwake />);
  await act(async () => {});
  expect(request).toHaveBeenCalledWith('screen');
  document.dispatchEvent(new Event('visibilitychange'));
  await act(async () => {});
  expect(request).toHaveBeenCalledTimes(2);
  unmount();
  expect(release).toHaveBeenCalledTimes(2);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(request).toHaveBeenCalledTimes(2);
});

it('should do without where the browser cannot or does not want to', async () => {
  giveScreen();
  render(<KeepAwake />).unmount();
  giveScreen(jest.fn(() => Promise.reject(new Error('Not allowed'))));
  const { unmount } = render(<KeepAwake />);
  await act(async () => {}); // Nothing is left unhandled
  unmount();
});
