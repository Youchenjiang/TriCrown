import React from 'react';
import { Linking, Platform } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ProjectLinks } from '../../../src/components/ProjectLinks';

const PROJECT = 'https://github.com/Youchenjiang/TriCrown';
const links = () => screen.getAllByRole('link');

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

it('should lead to the project from the app, and to no file to install', () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  render(<ProjectLinks />);
  expect(links()).toHaveLength(1);
  fireEvent.press(screen.getByRole('link', { name: 'GitHub' }));
  expect(open.mock.calls).toEqual([[PROJECT]]);
  expect(screen.queryByText(/Android/)).toBeNull();
});

it('should lead to the Android version too on the web', () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  render(<ProjectLinks />);
  expect(links().map(({ props }) => props.href)).toEqual([`${PROJECT}/releases`, PROJECT]);
});

it('should not mind a phone without a browser', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No browser'));
  render(<ProjectLinks />);
  await act(async () => fireEvent.press(links()[0]));
  expect(warn).toHaveBeenCalled();
});
