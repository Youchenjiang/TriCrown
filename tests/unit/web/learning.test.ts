/**
 * Browsers fetch what a master learned when somebody comes to its game; until then the hard
 * computer sits in for it
 */

import { findGame } from '../../../src/games';
import { hasLearned, learn } from '../../../src/games/learning';
import { useBoardGames } from '../../../src/store/boardGames';

const GAMES = ['dark-chess', 'three-luzhanqi', 'three-checkers', 'three-reversi'];

describe('On phones', () => {
  it('should all be in the app', async () => {
    GAMES.forEach(id => expect(hasLearned(id)).toBe(true));
    expect(await learn('three-reversi')).toBe(true);
  });
});

describe('In browsers', () => {
  it('should know how to fetch parts of the app before anything else runs', () => {
    const order: string[] = [];
    const noteFor = (name: string) => () => {
      order.push(name);
      return {
        installBackButton: jest.fn(),
        installKeyboard: jest.fn(),
        installPageLanguage: jest.fn(),
        default: () => null,
      };
    };
    jest.isolateModules(() => {
      jest.doMock('@expo/metro-runtime', noteFor('fetching'));
      jest.doMock('../../../src/web/backButton', noteFor('buttons'));
      jest.doMock('../../../src/web/keyboard', noteFor('keys'));
      jest.doMock('../../../src/web/pageLanguage', noteFor('words'));
      jest.doMock('../../../App.tsx', noteFor('app'));
      require('../../../App.web.tsx');
    });
    expect(order).toEqual(['fetching', 'buttons', 'keys', 'words', 'app']);
  });

  it.each(GAMES)('should come later for %s, all of it', async id => {
    await jest.isolateModulesAsync(async () => {
      const learning = require('../../../src/games/learning');
      const own = require(`../../../src/games/${id}/learned.web.ts`);
      const names = Object.keys(own);
      expect(learning.hasLearned(id)).toBe(false);
      expect(names.every(name => own[name] === undefined)).toBe(true);
      expect(await Promise.all([learning.learn(id), learning.learn(id)])).toEqual([true, true]);
      expect(learning.hasLearned(id)).toBe(true);
      const whole = require(`../../../src/games/${id}/learned.ts`);
      expect(names.sort()).toEqual(Object.keys(whole).sort());
      names.forEach(name => expect(own[name]).toBe(whole[name]));
    });
  });

  it('should have the hard one play meanwhile, and try again after a lost connection', async () => {
    const { fetchLater } = require('../../../src/games/learning');
    const reversi = findGame('three-reversi')!;
    const levels = jest.spyOn(reversi, 'chooseAction');
    let isConnected = false;
    fetchLater(
      'three-reversi',
      () => (isConnected ? Promise.resolve({}) : Promise.reject()),
      () => {}
    );
    const store = useBoardGames.getState();
    [0, 1].forEach(index => store.setOther('three-reversi', index, 'master'));
    store.setOwn('three-reversi', 'normal');

    const levelNow = () => {
      levels.mockClear();
      store.start('three-reversi');
      for (let turn = 0; turn < 3; turn++) store.playComputerTurn('three-reversi');
      return levels.mock.calls.map(([, , level]) => level).sort();
    };
    expect(await learn('three-reversi')).toBe(false);
    expect(levelNow()).toEqual(['hard', 'hard', 'normal']);
    isConnected = true;
    expect(await learn('three-reversi')).toBe(true);
    expect(levelNow()).toEqual(['master', 'master', 'normal']);
    levels.mockRestore();
  });
});
