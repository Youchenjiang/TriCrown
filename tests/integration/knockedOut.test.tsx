/**
 * The person is knocked out while two computers can still play: they are told, the game goes on by
 * itself until it is decided, and another one can begin at any time, with the end of the old one
 * played out behind it
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import { createInitialMatch } from '../../src/core/BoardGenerator';
import { chooseComputerAction } from '../../src/core/ComputerPlayer';
import { executeAction } from '../../src/core/GameEngine';
import { GAME_MODES } from '../../src/core/GameModes';
import type { Action, Match } from '../../src/core/types';
import { BOARD_GAMES, findGame } from '../../src/games';
import { State, countPieces } from '../../src/games/tan-qi/engine';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { Tally, countGames, useScores } from '../../src/store/scoreStore';

const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const press = (text: string) => fireEvent.press(screen.getByText(text));
const pressIcon = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

/** Always the same numbers, one after the other */
function countOn(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Math, 'random').mockImplementation(countOn(7));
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
    pace: 'fast',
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

/** The first position of some game among easy computers in which player 0 is about to go out */
function darkChessBeforeOut(): { match: Match; action: Action } {
  const random = countOn(4);
  for (let game = 0; game < 200; game++) {
    let match = createInitialMatch(GAME_MODES.threeKingdoms);
    while (match.status !== 'ended') {
      const action = chooseComputerAction(match, 'easy', { random });
      const next = executeAction(match, action);
      const own = match.playerFactionMap[0];
      if (own && next.lastAction?.eliminatedFactionIds.includes(own)) {
        if (next.status === 'ended') break;
        return { match, action };
      }
      match = next;
    }
  }
  throw new Error('Never out');
}

/**
 * A position in which player 0 is about to go out. Pieces that are shot can be gone soon, so there
 * have to be enough of them left for the others to play on for a while.
 */
function playBeforeOut(id: string, start: () => unknown) {
  const { engine, chooseAction } = findGame(id)!;
  const options = { random: countOn(4), isPastDeadline: () => true, recent: [] };
  for (let game = 0; game < 200; game++) {
    let state = start();
    while (!engine.result(state)) {
      const [player] = engine.playersToAct(state);
      const legal = engine.legalActions(state, player);
      // Without time to think, the computers of 軍棋 never get at a flag, but chance does
      const isByChance = id === 'three-luzhanqi' && engine.playersToAct(state).length === 1;
      const action = isByChance
        ? legal[Math.floor(options.random() * legal.length)]
        : chooseAction(engine.viewFor(state, player), player, 'easy', options);
      const next = engine.apply(state, player, action);
      if (engine.isOut(next, 0)) {
        const isNearlyOver =
          id === 'tan-qi' && [1, 2].some(side => countPieces(next as State, side) < 2);
        if (engine.result(next) || isNearlyOver) break;
        return { state, player, action };
      }
      state = next;
    }
  }
  throw new Error('Never out');
}

interface Table {
  name: string;
  /** Up to the action that knocks the person out, and that one */
  goOut: () => void;
  steps: () => number;
  isEnded: () => boolean;
  losses: () => number;
  /** Who won the latest game that was kept, or null while none is */
  kept: () => { outcome: string; winnerColor: string | null } | undefined;
}

const darkChess: Table = {
  name: '暗棋',
  goOut: () => {
    const { match, action } = darkChessBeforeOut();
    act(() => useGameStore.setState({ match, history: [] }));
    const { capturePiece, movePiece, flipPiece } = useGameStore.getState();
    act(() => {
      if (action.type === 'flip') flipPiece(action.pieceIndex);
      else (action.type === 'move' ? movePiece : capturePiece)(action.fromIndex, action.toIndex);
    });
  },
  steps: () => useGameStore.getState().match!.turnCount ?? 0,
  isEnded: () => useGameStore.getState().match!.status === 'ended',
  losses: () =>
    Object.values(useGameStore.getState().records).reduce((sum, { losses }) => sum + losses, 0),
  kept: () => useGameStore.getState().pastGames[0],
};

const plugIn = (id: string): Table => {
  const { name, engine } = findGame(id)!;
  const play = () => useBoardGames.getState().plays[id];
  return {
    name,
    goOut: () => {
      const { state, player, action } = playBeforeOut(id, () => engine.start(3, Math.random));
      act(() => useBoardGames.setState({ plays: { [id]: { ...play(), state, steps: [] } } }));
      act(() => useBoardGames.getState().act(id, player, action));
    },
    steps: () => play().steps.length,
    isEnded: () => engine.result(play().state) !== null,
    losses: () =>
      Object.values(useBoardGames.getState().records).reduce((sum, { losses }) => sum + losses, 0),
    kept: () => useBoardGames.getState().pastPlays[0],
  };
};

const TABLES = [darkChess, ...['three-xiangqi', 'three-luzhanqi', 'tan-qi'].map(plugIn)];

async function open({ name }: Table) {
  render(<App />);
  await act(async () => {});
  act(() =>
    useBoardGames.setState({
      others: Object.fromEntries(BOARD_GAMES.map(({ id }) => [id, ['easy', 'easy']])),
    })
  );
  press(name);
  press('開始');
}
const waitFor = (isThere: () => unknown, ms: number) => {
  for (let i = 0; i < ms / 100 && !isThere(); i++) wait(100);
};
const countOf = (tally: Tally) => countGames([tally]);
const banner = () => screen.queryByTestId('out-banner');

describe.each(TABLES.map(table => [table.name, table] as const))(
  'Knocked out in %s',
  (_, table) => {
    it('should tell it, and play on to the end without a press', async () => {
      await open(table);
      table.goOut();
      waitFor(banner, 10_000);
      expect(banner()).toBeTruthy();
      expect(screen.getByTestId('turn-text').props.children).toBe('你出局了');
      expect(table.losses()).toBe(1);
      const steps = table.steps();
      waitFor(() => !banner(), 3000);
      expect(banner()).toBeNull();
      expect(table.steps()).toBe(steps);
      expect(screen.getByText('再來一局')).toBeTruthy();

      pressIcon('速度 1 倍');
      pressIcon('速度 2 倍');
      waitFor(table.isEnded, 600_000);
      expect(table.isEnded()).toBe(true);
      expect(banner()).toBeNull(); // Told once
      waitFor(() => screen.queryByTestId(/^ending-/), 20_000);
      fireEvent.press(screen.getByTestId(/^ending-/));
      expect(screen.getByText(/^(電腦[一二]贏了！|和棋)$/)).toBeTruthy();
      expect(table.losses()).toBe(1);
      expect(useScores.getState().own!.tallies[0]).toEqual({ wins: 0, losses: 1, draws: 0 });
    });

    it('should go on after a visit to the menu, and begin another game at any time', async () => {
      await open(table);
      table.goOut();
      waitFor(banner, 10_000);
      waitFor(() => !banner(), 3000);
      wait(3000);
      const steps = table.steps();
      pressIcon('選單');
      wait(5000);
      expect(table.steps()).toBe(steps); // Nobody looks on
      press(`繼續${table.name}`);
      expect(screen.getByTestId('turn-text').props.children).toBe('你出局了');
      wait(1000);
      expect(banner()).toBeNull(); // No news by now
      waitFor(() => table.steps() > steps, 10_000);
      expect(table.steps()).toBeGreaterThan(steps);

      press('再來一局');
      expect(table.steps()).toBe(0);
      expect(screen.queryByText('你出局了')).toBeNull();
      expect(screen.getByRole('button', { name: '悔棋' })).toBeTruthy();

      // The computers settle the old game behind the new one, whose score waits for it
      expect(table.kept()).toBeUndefined();
      expect(screen.queryByTestId('round-banner')).toBeNull();
      const isSettled = () => useScores.getState().expected === 0;
      for (let i = 0; i < 2000 && !isSettled(); i++) wait(1);
      expect(isSettled()).toBe(true);
      const { outcome, winnerColor } = table.kept()!;
      expect(outcome).toBe('loss');
      const [own, ...computers] = useScores.getState().own!.tallies;
      expect(own).toEqual({ wins: 0, losses: 1, draws: 0 });
      expect(computers.map(({ wins }) => wins).sort()).toEqual(winnerColor ? [0, 1] : [0, 0]);
      expect(computers.map(countOf)).toEqual([1, 1]);
      expect(screen.getByTestId('round-banner')).toBeTruthy();
      expect(screen.getByText('第 2 局')).toBeTruthy();
      expect(table.losses()).toBe(1);
    });
  }
);
