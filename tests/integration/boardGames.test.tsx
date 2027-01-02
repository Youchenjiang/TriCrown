/**
 * Plays the games that plug in through what is on the screen: one open game, and a tiny one with
 * secrets, everybody preparing at once, and people knocked out
 */

import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import { PlayReplay } from '../../src/components/PlayReplay';
import { PlayerCards } from '../../src/components/PlayerCards';
import { findGame } from '../../src/games';
import { useBoardGames } from '../../src/store/boardGames';
import { useGameStore } from '../../src/store/gameStore';
import { useOnlineStore } from '../../src/store/onlineStore';
import { useScores } from '../../src/store/scoreStore';
import type { SeatState } from '../../src/net/room';
import type { Play, Step } from '../../src/store/play';
import type { Player, Seat } from '../../src/store/seats';
import type { State } from '../helpers/secretGame';

jest.mock('../../src/games', () => {
  const { secretGame } = jest.requireActual('../helpers/secretGame');
  const actual = jest.requireActual('../../src/games');
  const games = [...actual.BOARD_GAMES, secretGame];
  return { BOARD_GAMES: games, findGame: (id: string) => games.find(({ id: i }) => i === id) };
});

const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));
/** The last position, and past how it ended to the result */
const waitForResult = () => {
  wait(1150);
  fireEvent.press(screen.getByTestId(/^ending-/));
};
const press = (text: string) => fireEvent.press(screen.getByText(text));
const pressIcon = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const does = (action: object) => fireEvent.press(screen.getByTestId(JSON.stringify(action)));
const numbers = () => screen.getByTestId('numbers').props.children;
/** What the strong computers are called in the games that have animals */
const ANIMAL = /老虎|狐狸|鱷魚|烏龜|虎王|狐仙|鱷霸|龜爺/;
const secrets = () => useBoardGames.getState().plays.secrets;

beforeEach(() => {
  jest.useFakeTimers();
  useGameStore.setState({
    introducedModeIds: ['secrets', 'three-checkers'],
    match: null,
    playbackSpeed: 1,
  });
  useBoardGames.setState({
    others: {},
    variants: {},
    animals: {},
    records: {},
    pastPlays: [],
    plays: {},
    apart: null,
    suggestion: null,
    lastGameId: null,
  });
  useScores.setState({ own: null, room: null });
});
afterEach(() => jest.useRealTimers());

async function openTable(name: string, others: Seat[]) {
  render(<App />);
  await act(async () => {});
  act(() => useBoardGames.setState({ others: { secrets: others, 'three-checkers': others } }));
  press(name);
}

/** The two buttons under the table, the big one first */
const startButtons = () =>
  screen.getAllByText(/^(繼續|新的一局)$/).map(text => text.props.children);

it.each(['three-checkers', 'three-xiangqi', 'three-luzhanqi', 'three-reversi', 'tan-qi'])(
  'should put a new game first in %s once somebody else sits down, until they are back',
  async id => {
    const { name } = findGame(id)!;
    await openTable(name, ['normal', 'normal']);
    act(() => {
      const { start, setOther } = useBoardGames.getState();
      setOther(id, 0, 'normal');
      start(id);
      const { plays } = useBoardGames.getState();
      const step = { player: 0, action: null, before: plays[id].state };
      useBoardGames.setState({ plays: { [id]: { ...plays[id], steps: [step] } } });
    });
    expect(startButtons()).toEqual(['繼續', '新的一局']);
    act(() => useBoardGames.getState().setOther(id, 1, 'friend'));
    expect(startButtons()).toEqual(['新的一局', '繼續']);
    act(() => useBoardGames.getState().setOther(id, 1, 'hard'));
    expect(startButtons()).toEqual(['新的一局', '繼續']);
    act(() => useBoardGames.getState().setOther(id, 1, 'normal'));
    expect(startButtons()).toEqual(['繼續', '新的一局']);
  }
);

describe('跳棋', () => {
  it('should play against computers, undo, and go on from the home screen', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0); // The person starts
    await openTable('跳棋', ['normal', 'normal']);
    press('開始');
    expect(screen.getByText('走到對面同色的角')).toBeTruthy();
    pressIcon('提示');
    const { suggestion } = useBoardGames.getState();
    const { from, to } = suggestion as { from: number; to: number };
    expect(screen.getByTestId(`suggested-${to}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId(`cell-${from}`));
    fireEvent.press(screen.getByTestId(`cell-${to}`));
    expect(screen.getByText('電腦在想…')).toBeTruthy();
    wait(800);
    wait(800);
    expect(screen.getByText(/^電腦一.+ 電腦二.+/)).toBeTruthy();
    expect(useBoardGames.getState().plays['three-checkers'].steps).toHaveLength(3);
    pressIcon('悔棋');
    expect(useBoardGames.getState().plays['three-checkers'].steps).toHaveLength(0);

    fireEvent.press(screen.getByTestId(`cell-${from}`));
    fireEvent.press(screen.getByTestId(`cell-${to}`));
    pressIcon('選單');
    press('繼續跳棋');
    expect(screen.getByTestId('cell-0')).toBeTruthy();
    pressIcon('選單');
    press('跳棋');
    press('新的一局');
    press('重新開始');
    expect(useBoardGames.getState().plays['three-checkers'].steps).toHaveLength(0);
    jest.restoreAllMocks();
  });

  it('should show the rules before the first game, and in the menu afterwards', async () => {
    useGameStore.setState({ introducedModeIds: [] });
    await openTable('跳棋', ['easy', 'easy']);
    press('開始');
    wait(3000);
    expect(useBoardGames.getState().plays['three-checkers'].steps).toHaveLength(0);
    expect(screen.getByText('走到旁邊的空洞')).toBeTruthy();
    press('開始玩');
    pressIcon('玩法');
    expect(screen.getByText('走到旁邊的空洞')).toBeTruthy();
    press('知道了');
    pressIcon('選單');
    act(() => useBoardGames.getState().setVariant('three-checkers', 'large'));
    pressIcon('玩法');
    pressIcon('跳棋玩法');
    expect(screen.getByText('十顆先全到對面就贏')).toBeTruthy(); // On the chosen board
  });
});

describe('彈棋', () => {
  const play = () => useBoardGames.getState().plays['tan-qi'];
  /** The person begins, everybody is ready, and only these pieces are left */
  async function openAt(places: Record<number, [number, number]>) {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    useGameStore.setState({ introducedModeIds: ['tan-qi'] });
    await openTable('彈棋', ['normal', 'normal']);
    press('開始');
    act(() => {
      const state = play().state as { spots: unknown[] };
      const spots = state.spots.map((_, piece) => places[piece] ?? null);
      const ready = [true, true, true];
      const now = { ...play(), state: { ...state, spots, ready, round: 2, count: 3 }, steps: [] };
      useBoardGames.setState({ plays: { 'tan-qi': now } });
    });
  }
  const isOff = (name: string) =>
    screen.getByRole('button', { name }).props.accessibilityState.disabled;
  const shoot = () =>
    act(() => useBoardGames.getState().act('tan-qi', 0, { piece: 1, dx: 200, dy: 0 }));
  afterEach(() => jest.restoreAllMocks());

  it('should change the picture only once between choosing and shooting', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    useGameStore.setState({ introducedModeIds: ['tan-qi'] });
    await openTable('彈棋', ['normal', 'normal']);
    press('開始');
    const area = () => screen.getByTestId('board-area');
    const isSeen = () => StyleSheet.flatten(area().props.style).opacity !== 0;
    expect(isSeen()).toBe(false); // Not before its size is known
    const layout = { width: 600, height: 610 }; // A tablet held sideways
    fireEvent(area(), 'layout', { nativeEvent: { layout } });
    expect(isSeen()).toBe(true);

    const seen = [screen.getByTestId('arena').props.style];
    press('開戰');
    for (let ms = 0; ms < 2000 && play().steps.length < 3; ms += 4) {
      const now = screen.getByTestId('arena').props.style;
      if (JSON.stringify(now) !== JSON.stringify(seen[seen.length - 1])) seen.push(now);
      expect(screen.getByText('等別人排好')).toBeTruthy(); // And no word blinks
      wait(4);
    }
    expect(play().steps).toHaveLength(3);
    expect(seen).toHaveLength(1);
    expect(screen.getByTestId('fence')).toBeTruthy();
  });

  it('should keep the news to itself until the board has shown the shot', async () => {
    await openAt({ 1: [0, 0], 5: [700, 0], 6: [0, -500], 10: [0, 500] });
    expect(screen.getAllByText('剩 1')).toHaveLength(2);
    shoot();
    expect(screen.getByText('剩 2')).toBeTruthy();
    expect(screen.queryByText(/電腦在想/)).toBeNull();
    expect(isOff('提示')).toBe(true);
    wait(300);
    expect(play().steps).toHaveLength(1); // The computers wait too
    wait(3000);
    expect(screen.queryByText('剩 2')).toBeNull();
    expect(screen.getByText('電腦在想…')).toBeTruthy();
    wait(800);
    expect(play().steps).toHaveLength(2);
  });

  it('should show who won only after the last shot', async () => {
    await openAt({ 1: [0, 0], 5: [700, 0] });
    shoot();
    wait(400);
    expect(screen.queryByText('結束')).toBeNull();
    wait(3000);
    expect(screen.getByText('結束')).toBeTruthy();
    waitForResult();
    expect(screen.getByText('你贏了！')).toBeTruthy();
    press('回顧');
    pressIcon('從頭');
    pressIcon('播放');
    wait(900);
    expect(screen.getByText('1／1 步')).toBeTruthy();
  });
});

describe('Looking back', () => {
  const review = async (id: string, name: string, count: number) => {
    await openTable(name, ['easy', 'easy']);
    act(() => useBoardGames.getState().start(id));
    const game = findGame(id)!;
    act(() => {
      for (let i = 0; i < count; i++) {
        const { state, seats } = useBoardGames.getState().plays[id];
        const [player] = game.engine.playersToAct(state);
        const [action] = game.engine.legalActions(state, player);
        if (seats[player]) useBoardGames.getState().act(id, player, action);
      }
    });
    const play = useBoardGames.getState().plays[id];
    screen.unmount();
    render(<PlayReplay game={game} play={play} firstStep={0} buttons={[]} />);
    return play.steps.length;
  };
  const pressSpeed = (now: string) => pressIcon(`速度 ${now} 倍`);

  it.each([
    ['three-checkers', '跳棋'],
    ['three-xiangqi', '象棋'],
    ['three-luzhanqi', '軍棋'],
    ['three-reversi', '黑白棋'],
  ])('should go faster and slower in %s', async (id, name) => {
    const last = await review(id, name, 12);
    pressSpeed('1');
    pressSpeed('2');
    pressIcon('播放');
    for (let i = 0; i < 4; i++) wait(201);
    expect(screen.getByText(`4／${last} 步`)).toBeTruthy();
    pressSpeed('4');
    wait(1500);
    expect(screen.getByText(`4／${last} 步`)).toBeTruthy();
    wait(110);
    expect(screen.getByText(`5／${last} 步`)).toBeTruthy();
    // Goes on from where it was, not from the beginning of the wait
    wait(1400);
    pressSpeed('0.5');
    wait(110);
    expect(screen.getByText(`6／${last} 步`)).toBeTruthy();
    expect(useGameStore.getState().playbackSpeed).toBe(1);
  });

  it('should let the pieces of 彈棋 slide faster too', async () => {
    const last = await review('tan-qi', '彈棋', 6);
    const { steps } = useBoardGames.getState().plays['tan-qi'];
    const { ms } = findGame('tan-qi')!.showingOf!(
      steps[3].before,
      steps[3].player,
      steps[3].action,
      false
    );
    for (let i = 0; i < 4; i++) pressIcon('下一步');
    pressSpeed('1');
    wait(ms / 2 - 60);
    expect(screen.queryByTestId('piece-0')).toBeNull(); // Still sliding
    wait(120);
    expect(screen.getAllByTestId(/^piece-/).length).toBeGreaterThan(10);
    pressIcon('播放');
    wait((ms + 800) / 2 + 20);
    expect(screen.getByText(`5／${last} 步`)).toBeTruthy();
  });
});

describe('The master', () => {
  it.each([
    ['象棋', 'three-xiangqi'],
    ['軍棋', 'three-luzhanqi'],
    ['跳棋', 'three-checkers'],
    ['黑白棋', 'three-reversi'],
    ['彈棋', 'tan-qi'],
  ])('should have a seat at %s', async (name, id) => {
    await openTable(name, ['normal', 'normal']);
    fireEvent.press(screen.getByLabelText('左邊：電腦普通'));
    fireEvent.press(screen.getByText('大師'));
    expect(screen.getByLabelText(/^左邊：電腦大師/)).toBeTruthy();
    expect(useBoardGames.getState().others[id]).toEqual(['master', 'normal']);
  });

  it('should not sit at a table without one', async () => {
    await openTable('猜數', ['normal', 'normal']);
    fireEvent.press(screen.getByLabelText('左邊：電腦普通'));
    expect(screen.queryByText('大師')).toBeNull();
  });

  it('should have its animal on its card, and nobody else', () => {
    const game = findGame('tan-qi')!;
    const play: Play = {
      id: 1,
      gameId: 'tan-qi',
      seats: ['you', 'master', 'hard'],
      state: game.engine.start(3, () => 0),
      steps: [],
      characters: [null, { animal: 'fox', mood: 0 }, { animal: 'croc', mood: 0 }],
    };
    const { unmount } = render(<PlayReplay game={game} play={play} firstStep={0} buttons={[]} />);
    const spoken = (player: number) =>
      screen.getByTestId(`player-${player}`).props.accessibilityLabel;
    expect(spoken(0)).not.toMatch(ANIMAL);
    expect(spoken(1)).toMatch('狐仙');
    expect(spoken(2)).toMatch('鱷魚');
    expect(screen.getByTestId('animal-fox-master')).toBeTruthy();
    unmount();
    // A game from before there were any
    render(
      <PlayReplay
        game={game}
        play={{ ...play, characters: undefined }}
        firstStep={0}
        buttons={[]}
      />
    );
    expect(spoken(1)).not.toMatch(ANIMAL);
    expect(screen.queryByTestId(/^animal-/)).toBeNull();
  });

  it('should be drawn at the table, and stay there game after game', async () => {
    render(<App />);
    await act(async () => {});
    act(() => useBoardGames.setState({ others: { 'tan-qi': ['master', 'hard'] } }));
    press('彈棋');
    const seat = (side: string) => screen.getByLabelText(new RegExp(`^${side}：`));
    const nameAt = (side: string) =>
      (seat(side).props.accessibilityLabel as string).match(ANIMAL)![0];
    const [left, right] = ['左邊', '右邊'].map(nameAt);
    expect(left).toMatch(/虎王|狐仙|鱷霸|龜爺/);
    expect(right).toMatch(/老虎|狐狸|鱷魚|烏龜/);
    // They change sides together with their seats
    pressIcon('左右對調');
    expect(['左邊', '右邊'].map(nameAt)).toEqual([right, left]);
    press('開始');
    const cards = () =>
      [1, 2].map(p => screen.getByTestId(`player-${p}`).props.accessibilityLabel as string);
    const check = () => {
      expect(cards()[0]).toMatch(right);
      expect(cards()[1]).toMatch(left);
    };
    check();
    act(() => useBoardGames.getState().rematch('tan-qi'));
    check();
  });

  it('should tell in the review of 軍棋 too, from a button beside the others', () => {
    const game = findGame('three-luzhanqi')!;
    const steps: Step[] = [];
    let state = game.engine.start(2, () => 0) as object;
    for (let i = 0; i < 4; i++) {
      const [player] = game.engine.playersToAct(state);
      const [action] = game.engine.legalActions(state, player);
      steps.push({ player, action, before: state });
      state = game.engine.apply(state, player, action) as object;
    }
    const play: Play = {
      id: 1,
      gameId: 'three-luzhanqi',
      seats: ['you', 'master'],
      state,
      steps,
    };
    render(<PlayReplay game={game} play={play} firstStep={1} buttons={[]} />);
    const bulb = () => screen.getByLabelText('大師會怎麼做');
    expect(bulb().props.accessibilityState).toEqual({ disabled: true }); // Still setting up
    pressIcon('下一步');
    fireEvent.press(bulb());
    expect(screen.getByText(/大師會這樣：/)).toBeTruthy();
    pressIcon('下一步');
    expect(bulb().props.accessibilityState).toEqual({ disabled: true }); // The computer's turn
  });

  it('should leave out the games won on a card without room for both', () => {
    const before = Dimensions.get('window');
    const use = (window: typeof before) => act(() => Dimensions.set({ window, screen: window }));
    const widen = (width: number) => use({ width, height: 740, scale: 2, fontScale: 1 });
    const player = {
      color: 'red' as const,
      name: '電腦',
      text: '剩 5',
      isTurn: false,
      isOut: false,
    };
    const cards = [0, 1, 2].map(wins => ({
      ...player,
      animal: 'croc' as const,
      tally: { wins, losses: 0, draws: 0 },
    }));
    const seats: Play['seats'] = ['master', 'master', 'master'];
    widen(393);
    const { rerender } = render(<PlayerCards players={cards} seats={seats} />);
    expect(screen.getByText('2')).toBeTruthy();
    widen(320);
    expect(screen.queryByText('2')).toBeNull();
    expect(screen.getByTestId('player-2').props.accessibilityLabel).toMatch('2 勝');
    // Without a word for what they are like there is room
    rerender(
      <PlayerCards players={cards.map(card => ({ ...card, animal: undefined }))} seats={seats} />
    );
    expect(screen.getByText('2')).toBeTruthy();
    use(before);
  });

  it('should show what it would have done, when somebody asks while looking back', () => {
    const game = findGame('tan-qi')!;
    const steps: Step[] = [];
    let state = game.engine.start(2, () => 0) as object;
    for (let i = 0; i < 6; i++) {
      const [player] = game.engine.playersToAct(state);
      const [action] = game.engine.legalActions(state, player);
      steps.push({ player, action, before: state });
      state = game.engine.apply(state, player, action) as object;
    }
    const play: Play = { id: 1, gameId: 'tan-qi', seats: ['you', 'master'], state, steps };
    const own = steps.findIndex(({ player }, i) => i > 1 && player === 0);
    render(<PlayReplay game={game} play={play} firstStep={0} buttons={[]} />);
    expect(screen.queryByLabelText('大師會怎麼做')).toBeNull(); // Nobody shoots yet
    screen.unmount();
    render(<PlayReplay game={game} play={play} firstStep={own} buttons={[]} />);
    expect(screen.queryByTestId(/^suggested-/)).toBeNull();
    pressIcon('大師會怎麼做');
    wait(10_000);
    expect(screen.getByTestId(/^suggested-[0-4]$/)).toBeTruthy();
    expect(screen.getByText(/大師會這樣：/)).toBeTruthy();
    pressIcon('下一步');
    wait(10_000);
    expect(screen.queryByTestId(/^suggested-/)).toBeNull();
  });
});

describe('A game with secrets', () => {
  it('should cover the board while the phone goes from one person to the next', async () => {
    await openTable('猜數', ['friend', 'normal']);
    press('開始');
    wait(10);
    expect(screen.getByTestId('pass-phone')).toBeTruthy();
    expect(screen.getByText('換玩家一')).toBeTruthy();
    expect(screen.queryByTestId('numbers')).toBeNull();
    press('看棋盤');
    does({ hide: 3 });
    // The computer may prepare meanwhile, without anyone seeing what
    expect(numbers()).toBe('3,0,0');
    wait(5000);
    expect(screen.getByText('換玩家二')).toBeTruthy();
    expect(screen.queryByTestId('numbers')).toBeNull();
    press('看棋盤');
    expect(numbers()).toMatch(/^-1,0,/);
    does({ hide: 1 });
    wait(5000);
    press('看棋盤');
    expect((secrets().state as State).numbers).toEqual([3, 1, 2]);
    expect(numbers()).toBe('3,-1,-1');
    expect(screen.getByTestId('looks').props.children).toBe('0 0 ');
    fireEvent.press(screen.getByLabelText('綠方，玩家二，藏 ?'));
    expect(screen.getByText('數字 -1')).toBeTruthy();
    press('知道了');

    // Leaving and coming back covers it again
    pressIcon('選單');
    press('繼續猜數');
    wait(10);
    expect(screen.getByTestId('pass-phone')).toBeTruthy();
  });

  it('should not take back what was shown, and say why', async () => {
    await openTable('猜數', ['normal', 'normal']);
    press('開始');
    does({ hide: 1 });
    wait(800);
    wait(800);
    does({ guess: 1, at: 1 });
    pressIcon('悔棋');
    expect(screen.getByText('結果出來了，不能悔棋')).toBeTruthy();
    expect((secrets().state as State).turn).toBe(1);
  });

  it('should go on by itself when the person is out, then show everything at the end', async () => {
    await openTable('猜數', ['normal', 'normal']);
    press('開始');
    does({ hide: 1 });
    wait(800);
    wait(800);
    does({ pass: true });
    act(() => useBoardGames.getState().act('secrets', 1, { guess: 1, at: 0 }));
    const { length } = secrets().steps;
    expect(screen.getByTestId('turn-text').props.children).toBe('你出局了');
    expect(screen.queryByTestId('out-banner')).toBeNull(); // The action is seen first
    wait(1000);
    expect(screen.getByTestId('out-banner')).toBeTruthy();
    wait(1600);
    expect(secrets().steps).toHaveLength(length); // The computers wait until that was read
    wait(200);
    expect(screen.queryByTestId('out-banner')).toBeNull();
    expect(screen.queryByLabelText('悔棋')).toBeNull();
    expect(screen.queryByLabelText('提示')).toBeNull();
    wait(650);
    expect(secrets().steps).toHaveLength(length);
    wait(100);
    expect(secrets().steps).toHaveLength(length + 1); // As slowly as before
    pressIcon('暫停');
    wait(5000);
    expect(secrets().steps).toHaveLength(length + 1);
    pressIcon('播放');
    for (let i = 0; i < 7; i++) wait(750);
    waitForResult();
    expect(screen.getByText('和棋')).toBeTruthy();
    expect(screen.getByText('沒人猜中')).toBeTruthy();
    press('回顧');
    expect(numbers()).toBe('1,2,2');
    pressIcon('從頭');
    expect(numbers()).toBe('0,0,0');
    expect(screen.getByText('0／13 步　開局')).toBeTruthy();

    pressIcon('選單');
    pressIcon('歷史對局');
    await act(async () => {
      fireEvent.press(screen.getByLabelText(/^輸，你是紅方，猜數・普通，今天/));
    });
  });

  it('should offer a rematch, count the record and tell it at the table', async () => {
    await openTable('猜數', ['normal', 'empty']);
    press('開始');
    does({ hide: 1 });
    wait(800);
    fireEvent.press(screen.getByTestId('touch'));
    expect(screen.getByText('選一個')).toBeTruthy();
    does({ guess: 2, at: 1 });
    waitForResult();
    expect(screen.getByText('你贏了！')).toBeTruthy();
    press('再來一局');
    expect(screen.queryByText('你贏了！')).toBeNull();
    expect(numbers()).toBe('0,0');
    pressIcon('選單');
    press('猜數');
    press('戰績');
    expect(screen.getByText('1 勝 0 敗 0 和')).toBeTruthy();
  });

  it('should let one choose the board of 跳棋, which counts as another game', async () => {
    await openTable('跳棋', ['normal', 'friend']);
    press('開始');
    const cells = () => screen.getAllByTestId(/^cell-/).length;
    expect(cells()).toBe(73);
    const { state, seats } = useBoardGames.getState().plays['three-checkers'];
    const game = findGame('three-checkers')!;
    const [player] = game.engine.playersToAct(state);
    expect(seats).toHaveLength(3);
    act(() => {
      const [action] = game.engine.legalActions(state, player);
      useBoardGames.getState().act(game.id, player, action);
    });
    pressIcon('選單');
    press('跳棋');
    expect(startButtons()).toEqual(['繼續', '新的一局']);

    press('更多');
    expect(screen.queryByTestId('record')).toBeNull(); // Not alone against computers
    const boards = screen.getAllByRole('radio');
    expect(boards.map(b => b.props.accessibilityLabel)).toEqual([
      '棋盤小，10 顆',
      '棋盤小，6 顆',
      '棋盤標準，10 顆',
      '棋盤大，10 顆',
    ]);
    expect(boards[0].props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(screen.getByTestId('variant-standard'));
    press('完成');
    expect(startButtons()).toEqual(['新的一局', '繼續']);
    press('新的一局');
    press('重新開始');
    expect(cells()).toBe(121);
  });
});

describe('With other phones', () => {
  const online = (state: object) =>
    act(() => useOnlineStore.setState({ stage: 'playing', gameId: 'secrets', ...state }));
  const others = ['here', 'here', 'here'] as SeatState[];
  const game = () => useBoardGames.getState().apart!;

  async function sitDown(seats: Player[], state: object) {
    render(<App />);
    await act(async () => {});
    act(() => useBoardGames.getState().startApart('secrets', seats));
    online({
      seats: others,
      isHost: true,
      isOver: false,
      isCut: false,
      wantsAgain: false,
      ...state,
    });
  }
  afterEach(() => act(() => useOnlineStore.setState({ stage: 'lobby', gameId: null, seats: [] })));

  it('should offer another phone on both seats, and wait for it', async () => {
    await openTable('猜數', ['normal', 'normal']);
    for (const [index, side] of ['左邊', '右邊'].entries()) {
      fireEvent.press(screen.getByLabelText(`${side}：電腦普通`));
      fireEvent.press(screen.getAllByLabelText('別支手機')[0]);
      expect(useBoardGames.getState().others.secrets[index]).toBe('guest');
    }
    const open = jest.fn();
    const before = useOnlineStore.getState().open;
    act(() => useOnlineStore.setState({ open }));
    press('開始');
    expect(open).toHaveBeenCalledWith('secrets', ['you', 'guest', 'guest']);
    act(() => useOnlineStore.setState({ open: before }));
  });

  it('should be played where it runs, with a computer that waits like everybody', async () => {
    await sitDown(['guest', 'you', 'easy'], {});
    ['悔棋', '提示', '重來'].forEach(name => expect(screen.queryByLabelText(name)).toBeNull());
    does({ hide: 1 });
    act(() => void useBoardGames.getState().playFor(0, { hide: 3 }, 0));
    online({ seats: ['away', 'here', 'here'] });
    expect(screen.getByText('對手斷線，等對方回來')).toBeTruthy();
    wait(5000);
    expect(game().play.steps).toHaveLength(2);
    online({ seats: others });
    wait(5000);
    expect(game().play.steps).toHaveLength(3);
    expect(numbers()).toBe('-1,1,-1');
    expect(screen.getByText('對手在想…')).toBeTruthy();
    act(() => void useBoardGames.getState().playFor(0, { pass: true }, 3));
    expect(screen.getByText('輪到你')).toBeTruthy();
    expect(screen.getByText(/對手不猜/)).toBeTruthy();
  });

  it('should ask the phone that runs it, and show what it says', async () => {
    const askHost = jest.fn();
    await sitDown(['you', 'guest', 'guest'], { isHost: false });
    const { state } = game().play as { state: State };
    const seats: Player[] = ['guest', 'you', 'guest'];
    const follow = (now: State, isNew: boolean, steps = [] as Step[]) =>
      act(() =>
        useBoardGames
          .getState()
          .follow({ gameId: 'secrets', play: { seats, state: now, steps }, isNew, askHost })
      );
    follow(state, true);
    does({ hide: 2 });
    expect(askHost).toHaveBeenCalledWith({ hide: 2 }, 0);
    expect(screen.queryByTestId(JSON.stringify({ hide: 2 }))).toBeNull(); // Not twice
    const next = { ...state, numbers: [-1, 2, 0] };
    // Something that came with its secret left out
    follow(next, false, [{ player: 0, action: null, before: state }]);
    expect(numbers()).toBe('-1,2,0');
    expect(screen.getByText('對手在想…')).toBeTruthy();
    follow({ ...next, numbers: [-1, 2, -1], out: [false, true, false] }, false);
    expect(screen.getByText('你出局了')).toBeTruthy();
    wait(1000);
    expect(screen.queryByTestId('out-banner')).toBeNull();
    expect(screen.queryByText('再來一局')).toBeNull();
  });

  it('should let the host decide what happens when somebody leaves', async () => {
    const [letComputerPlay, leave] = [jest.fn(), jest.fn()];
    await sitDown(['you', 'guest', 'guest'], { letComputerPlay, leave });
    online({ seats: ['here', 'open', 'here'] });
    press('讓電腦接手');
    expect(letComputerPlay).toHaveBeenCalledTimes(1);
    online({ isHost: false });
    expect(screen.queryByText('讓電腦接手')).toBeNull();
    expect(screen.getByText('對手一離開了')).toBeTruthy(); // And waits for the host

    online({ isHost: false, isOver: true });
    press('選單');
    expect(leave).toHaveBeenCalledTimes(1);
    expect(screen.getByText('加入')).toBeTruthy();
  });

  it('should ask for another game, which begins when everybody wants it', async () => {
    const again = jest.fn(() => online({ wantsAgain: true }));
    await sitDown(['you', 'guest'], { again, seats: ['here', 'here'] });
    does({ hide: 1 });
    act(() => void useBoardGames.getState().playFor(1, { hide: 2 }, 0));
    does({ guess: 2, at: 1 });
    waitForResult();
    expect(screen.getByText('你贏了！')).toBeTruthy();
    press('再來一局');
    expect(again).toHaveBeenCalledTimes(1);
    expect(screen.getByText('等對手…')).toBeTruthy();
    press('回顧');
    // Also while looking back
    expect(screen.getByText('等對手…')).toBeTruthy();
    online({ wantsAgain: false });
    press('再來一局');
    expect(again).toHaveBeenCalledTimes(2);
    online({ isOver: true }); // Nobody left to play with
    expect(screen.queryByText('再來一局')).toBeNull();
  });
});
