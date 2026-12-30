/**
 * The app in a made-up language whose words are all Latin letters, so that every Chinese text
 * left on the screen, or read aloud, is one that a translation could not reach
 */

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import { news } from '../../version.json';
import { RuleCards } from '../../src/components/RuleCards';
import { BOARD_GAMES } from '../../src/games';
import { FIRST_LANGUAGE, LANGUAGES, t } from '../../src/i18n';
import { zhHant } from '../../src/i18n/zhHant';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { DEVICE, useLanguage } from '../../src/store/language';
import { useOwnComputer } from '../../src/store/ownComputer';
import type { Seat } from '../../src/store/seats';
import { OwnComputerScreen } from '../../src/screens/OwnComputerScreen.web';
import { DARK_CHESS_RULES } from '../../src/ui/darkChessRules';
import { createRandom } from '../games/checkGame';
import { CHINESE, DISGUISED } from '../helpers/translation';

jest.mock('../../src/bots/sandbox/host', () => ({
  countLanes: () => 2,
  startSeries: () => ({ stop: () => {} }),
  seatPrograms: () => ({ stop: () => {} }),
}));

type Element = ReturnType<typeof screen.getByText>;

/** What is printed on pieces, which is not what they are called */
const PRINTED =
  /^([帥仕相俥傌炮兵將士象馬車包卒王砲]|[綠紅黑]|[司軍師旅團營連排][令長]|工兵|炸彈|地雷|軍旗)$/;
const SPOKEN = ['accessibilityLabel', 'accessibilityHint', 'aria-label', 'placeholder', 'title'];

/** Everything on the screen that is Chinese, whether seen or heard */
function findChinese(node: Element = screen.root): string[] {
  if (typeof node.type !== 'string')
    return node.children.flatMap((child: Element | string) => look(child));
  const spoken = [...SPOKEN.map(key => node.props[key]), node.props.accessibilityValue?.text];
  return [
    ...spoken.filter(text => typeof text === 'string' && isChinese(text)),
    ...node.children.flatMap((child: Element | string) => look(child)),
  ];
}
const look = (child: Element | string): string[] => {
  if (typeof child !== 'string') return findChinese(child);
  return isChinese(child) && !PRINTED.test(child.trim()) ? [child] : [];
};
/** A language keeps its own name in all of them */
const isChinese = (text: string) => CHINESE.test(text) && text !== LANGUAGES[FIRST_LANGUAGE].name;

/** News that nobody translated is shown as it is */
const expectNoChinese = () => {
  const found = findChinese().filter(text => !news.includes(text.replace(/^[・•]\s*/, '')));
  expect([...new Set(found)]).toEqual([]);
};

const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const press = (text: string) => fireEvent.press(screen.getAllByText(text)[0]);
const pressIcon = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

/** As people do it: the app has long been running in Chinese when they choose */
async function openInOther() {
  render(<App />);
  await act(async () => {});
  expect(findChinese().length).toBeGreaterThan(5);
  act(() => useLanguage.getState().choose('xx'));
}

beforeEach(() => {
  jest.useFakeTimers();
  LANGUAGES.xx = { name: 'Xx', words: DISGUISED };
  useGameStore.setState({
    own: 'you',
    others: ['easy', 'easy'],
    match: null,
    history: [],
    error: null,
    introducedModeIds: ['classic', 'three-kingdoms', ...BOARD_GAMES.map(({ id }) => id)],
  });
  useBoardGames.setState({ plays: {}, owns: {}, others: {}, pastPlays: [], records: {} });
});
afterEach(() => {
  act(() => useLanguage.getState().choose(DEVICE));
  delete LANGUAGES.xx;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Settings', () => {
  it('should not ask while there is one language', async () => {
    delete LANGUAGES.xx;
    render(<App />);
    await act(async () => {});
    pressIcon(zhHant.home.settings);
    expect(screen.queryByText(zhHant.settings.language)).toBeNull();
    expect(screen.queryByText(LANGUAGES[FIRST_LANGUAGE].name)).toBeNull();
  });

  it('should change everything at once, remember it, and follow the phone again', async () => {
    render(<App />);
    await act(async () => {});
    pressIcon(zhHant.home.settings);
    press('Xx');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@dark-chess:language', 'xx');
    expect(screen.queryByText(zhHant.common.done)).toBeNull();
    press(t.common.done);
    expectNoChinese();

    pressIcon(t.home.settings);
    expectNoChinese();
    press(t.settings.deviceLanguage);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('@dark-chess:language');
    expect(screen.getByText(zhHant.common.done)).toBeTruthy();
  });

  it('should open in the language of last time', async () => {
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async key =>
      key === '@dark-chess:language' ? 'xx' : null
    );
    render(<App />);
    await act(async () => {});
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    expect(useLanguage.getState().choice).toBe('xx');
    expectNoChinese();
  });
});

const GAMES = [
  { id: 'dark-chess', name: () => t.games.darkChess },
  ...BOARD_GAMES.map(game => ({ id: game.id, name: () => game.name })),
];

describe.each(GAMES)('$id', ({ id, name }) => {
  const seat = (own: Seat, others: Seat[]) =>
    act(() => {
      useGameStore.setState({ own: own as 'you', others });
      useBoardGames.setState({ owns: { [id]: own as 'you' }, others: { [id]: others } });
    });

  it('should have no Chinese left while computers play it to the end', async () => {
    const random = createRandom(3);
    jest.spyOn(Math, 'random').mockImplementation(random);
    await openInOther();
    seat('easy', ['easy', 'easy']);
    press(name());
    expectNoChinese();
    press(t.seats.watch);
    for (let i = 0; i < 60; i++) {
      wait(700);
      expectNoChinese();
    }
  }, 60000);

  it('should have no Chinese left wherever somebody taps', async () => {
    const random = createRandom(5);
    jest.spyOn(Math, 'random').mockImplementation(random);
    await openInOther();
    seat('you', ['friend', 'easy']);
    press(name());
    const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)];
    for (let i = 0; i < 80; i++) {
      const targets = screen.queryAllByTestId(/^(cell|target)-/);
      const onBoard = targets.length > 0 && random() < 0.6;
      const choices = screen.getAllByRole(/button|radio/);
      const target = onBoard ? pick(targets) : pick(choices);
      fireEvent.press(target);
      if (random() < 0.5) wait(pick([50, 300, 900]));
      if (useLanguage.getState().choice !== 'xx') {
        act(() => useLanguage.getState().choose('xx')); // That was a tap on the languages
      }
      expectNoChinese();
    }
  }, 60000);
});

it('should have no Chinese left on any card that explains a game', () => {
  useLanguage.getState().choose('xx');
  const all = [
    ...Object.values(DARK_CHESS_RULES),
    ...BOARD_GAMES.flatMap(({ playerCounts, variants, rules }) =>
      playerCounts.flatMap(count =>
        (variants?.map(variant => variant.id) ?? ['']).map(board => rules(count, board))
      )
    ),
  ];
  all.forEach(rules => {
    const { unmount } = render(<RuleCards title="" rules={rules} onClose={() => {}} />);
    rules.cards.forEach(({ line }, i) => {
      expect(screen.getByText(line)).toBeTruthy();
      expectNoChinese();
      if (i < rules.cards.length - 1) pressIcon(t.ruleCards.next);
    });
    press(t.ruleCards.details);
    expectNoChinese();
    unmount();
  });
});

it('should have no Chinese left on the page for a computer of ones own', async () => {
  useOwnComputer.setState({ ...useOwnComputer.getInitialState() });
  useLanguage.getState().choose('xx');
  const Screen = OwnComputerScreen!;
  render(<Screen onHome={() => {}} />);
  await act(async () => {});
  expectNoChinese();
});
