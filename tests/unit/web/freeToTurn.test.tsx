/**
 * @jest-environment jsdom
 */
/// <reference lib="dom" />

import { readFileSync } from 'fs';
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { FreeToTurn } from '../../../src/components/FreeToTurn.web';

const page = document.documentElement;
let full: Element | null = null;
const request = jest.fn(async () => {
  full = page;
});
const exit = jest.fn(async () => {
  full = null;
});
Object.defineProperty(document, 'fullscreenElement', { get: () => full });
document.exitFullscreen = exit;
const givePointer = (isCoarse: boolean) => {
  window.matchMedia = jest.fn(() => ({ matches: isCoarse })) as unknown as typeof matchMedia;
};
const tap = (id: string) =>
  act(async () => {
    const at = document.getElementById(id)!;
    at.dispatchEvent(new Event('pointerup', { bubbles: true }));
  });

beforeEach(() => {
  jest.clearAllMocks();
  full = null;
  page.requestFullscreen = request;
  givePointer(true);
  document.body.innerHTML =
    '<div id="menu"></div><div data-testid="board-area"><div id="piece"></div></div>';
});

it('should not ask for an upright phone while it is shown', () => {
  // The page looks for the same mark
  const html = readFileSync('public/index.html', 'utf8');
  const rules = html.match(/^.*#turn(::before)? \{$/gm)!.map(rule => rule.trim());
  expect(rules).toEqual([
    '#turn {',
    'html:not([data-turns]) #turn {',
    'html:not([data-turns]) #turn::before {',
  ]);

  const { rerender, unmount } = render(<FreeToTurn isSideways={false} />);
  expect(page.matches('[data-turns]')).toBe(true);
  rerender(<FreeToTurn isSideways />);
  expect(page.matches('[data-turns]')).toBe(true);
  unmount();
  expect(page.matches('[data-turns]')).toBe(false);
});

it('should hide the bars of the browser with the first tap on the board', async () => {
  const { rerender, unmount } = render(<FreeToTurn isSideways={false} />);
  await tap('piece');
  expect(request).not.toHaveBeenCalled();

  rerender(<FreeToTurn isSideways />);
  await tap('menu');
  expect(request).not.toHaveBeenCalled();
  await tap('piece');
  expect(request).toHaveBeenCalledTimes(1);
  // Somebody brought them back
  full = null;
  await tap('piece');
  expect(request).toHaveBeenCalledTimes(1);

  // Upright they come back, and turned again they may go again
  rerender(<FreeToTurn isSideways={false} />);
  expect(exit).not.toHaveBeenCalled();
  rerender(<FreeToTurn isSideways />);
  await tap('piece');
  expect(request).toHaveBeenCalledTimes(2);
  rerender(<FreeToTurn isSideways={false} />);
  expect(exit).toHaveBeenCalledTimes(1);

  rerender(<FreeToTurn isSideways />);
  await act(async () => {});
  await tap('piece');
  unmount();
  expect(exit).toHaveBeenCalledTimes(2);
});

it('should bring the bars back when they went only after the game was left', async () => {
  let go = () => {};
  request.mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        go = () => {
          full = page;
          resolve();
        };
      })
  );
  const { unmount } = render(<FreeToTurn isSideways />);
  await tap('piece');
  unmount();
  expect(exit).not.toHaveBeenCalled();
  await act(async () => go());
  expect(exit).toHaveBeenCalledTimes(1);
});

it('should leave the bars where they are on a computer, or where the browser refuses', async () => {
  givePointer(false);
  render(<FreeToTurn isSideways />);
  await tap('piece');
  expect(request).not.toHaveBeenCalled();

  givePointer(true);
  request.mockRejectedValueOnce(new Error('Not allowed'));
  render(<FreeToTurn isSideways />);
  await tap('piece'); // Nothing is left unhandled
  expect(request).toHaveBeenCalledTimes(1);
  expect(full).toBeNull();
});

it('should do without on iPhones', async () => {
  Object.assign(page, { requestFullscreen: undefined });
  render(<FreeToTurn isSideways />);
  await tap('piece');
  expect(page.matches('[data-turns]')).toBe(true);
});
