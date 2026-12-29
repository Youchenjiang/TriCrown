import React from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import game from '../../../src/games/tan-qi';
import { ARENA, Action, State } from '../../../src/games/tan-qi/engine';
import {
  COLUMN_EDGE,
  GAP,
  GRIP,
  TALLEST,
  TILT,
  TRAY_GAP,
  layoutFor,
  layoutOfOwnPart,
  splitForChoosing,
  zoomToOwnPart,
} from '../../../src/games/tan-qi/layout';
import { Shot, Spot } from '../../../src/games/tan-qi/physics';
import { CIRCLES, TEAMS } from '../../../src/games/tan-qi/places';
import { UNITS } from '../../../src/games/tan-qi/units';

const { Board, Emblem, engine } = game;
const SIZE = { width: 340, height: 560 };
const start = engine.start(3, () => 0);
/** Everybody has 將, 騎, 象, 車 and 卒, in this order */
const ORDER = [9, 4, 1, 5, 3];
const TEAM = ORDER.map((circle, kind): [number, number] => [circle, kind]);
const ready = [0, 1, 2].reduce(
  (state, player) => engine.apply(state, player, { team: TEAM }),
  start
);

const onAction = jest.fn();
const onHint = jest.fn();
type Props = Partial<React.ComponentProps<typeof Board>>;
const board = (props: Props) => (
  <Board
    state={ready}
    player={0}
    viewer={0}
    recent={[]}
    suggestion={null}
    {...SIZE}
    onAction={onAction}
    onHint={onHint}
    {...props}
  />
);

const finger = (name: string, id: string, [x, y]: Spot) =>
  fireEvent(screen.getByTestId(id), name, {
    nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y },
  });
/** Down on a place of the arena, and from there so far, in dp */
function drag(from: Spot, [dx, dy]: Spot, viewer = 0) {
  const [x, y] = layoutFor(SIZE.width, SIZE.height, 3, viewer).toScreen(from);
  finger('responderGrant', 'arena-board', [x, y]);
  finger('responderMove', 'arena-board', [x + dx, y + dy]);
  return () => finger('responderRelease', 'arena-board', [x + dx, y + dy]);
}

/** Where a circle is while the team is chosen */
function circleAt(circle: number): Spot {
  const { height } = StyleSheet.flatten(screen.getByTestId('line-up').props.style);
  return layoutOfOwnPart(SIZE.width, height).toScreen(CIRCLES[circle]);
}
/** From one circle to another, or a tap on one */
function carry(from: number, to: number) {
  finger('responderGrant', 'line-up', circleAt(from));
  finger('responderMove', 'line-up', circleAt(to));
  finger('responderRelease', 'line-up', circleAt(to));
}
const tap = (circle: number) => carry(circle, circle);
const pressKind = (kind: number) => fireEvent.press(screen.getByTestId(`kind-${kind}`));
/** What is brought when one begins now, by circle */
function broughtNow() {
  fireEvent.press(screen.getByText('開戰'));
  const action = onAction.mock.calls[onAction.mock.calls.length - 1][0];
  expect(engine.isAllowed!(start, 0, action)).toBe(true);
  return Object.fromEntries(action.team);
}

beforeEach(() => {
  jest.useFakeTimers();
  // Never answers, so that nothing changes behind a test's back
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(new Promise(() => {}));
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

describe('Choosing the pieces', () => {
  const OFFERED = Object.fromEntries(TEAMS[0]);
  // What was brought last is offered again, so every test begins with the first
  beforeEach(() => {
    const suggestion = engine.legalActions(start, 0)[0];
    render(board({ state: start, suggestion }));
    onHint.mockClear();
  });

  it('should begin at once with what is offered', () => {
    expect(broughtNow()).toEqual(OFFERED);
  });

  it('should swap the piece that was tapped for another kind, two of a kind at most', () => {
    tap(3); // 卒
    expect(onHint).toHaveBeenLastCalledWith('卒：個子小，不容易被撞到');
    pressKind(1);
    expect(onHint).toHaveBeenLastCalledWith('騎：衝得最快最遠');
    tap(9); // 將
    pressKind(1);
    expect(onHint).toHaveBeenLastCalledWith('騎最多帶 2 顆');
    pressKind(0); // What it is already
    expect(broughtNow()).toEqual({ ...OFFERED, 3: 1 });
  });

  const isChosen = (kind: number) =>
    screen.getByTestId(`kind-${kind}`).props.accessibilityState.selected;

  it('should also swap when the kind is tapped first, then the piece', () => {
    pressKind(1);
    expect(onHint).toHaveBeenLastCalledWith('點要換成騎的棋子');
    expect(isChosen(1)).toBe(true);
    tap(6); // Nobody stands there
    expect(isChosen(1)).toBe(true);
    tap(3); // 卒
    expect(isChosen(1)).toBe(false);
    pressKind(1);
    expect(onHint).toHaveBeenLastCalledWith('騎最多帶 2 顆');
    expect(isChosen(1)).toBe(false);
    tap(9); // Only chooses the piece, as nothing waits for it
    expect(onHint).toHaveBeenLastCalledWith('將：撞出別人，再彈一次');
    expect(broughtNow()).toEqual({ ...OFFERED, 3: 1 });
  });

  it('should let one think better of a kind, by tapping it again or moving a piece', () => {
    pressKind(4);
    pressKind(4);
    expect(onHint).toHaveBeenLastCalledWith('點棋子，換兵種或換位置');
    pressKind(4);
    tap(3); // One of that kind already: chosen, not replaced
    expect(onHint).toHaveBeenLastCalledWith('卒：個子小，不容易被撞到');
    tap(3);
    pressKind(4);
    carry(9, 0);
    expect(isChosen(4)).toBe(false);
    const { 9: general, ...others } = OFFERED;
    expect(broughtNow()).toEqual({ ...others, 0: general });
  });

  describe('from the tray', () => {
    const [left, top] = [10, 100];
    /** Somewhere on the board, as the page counts */
    const onPage = ([x, y]: Spot): Spot => [x + left, y + top];
    const event = ([x, y]: Spot) => ({ nativeEvent: { pageX: x, pageY: y } });
    const asks = (name: string, at: Spot): boolean =>
      screen.getByTestId('tray').props[name](event(at));
    const kindAt = (kind: number): Spot => onPage([(SIZE.width * (kind + 0.5)) / 5, 450]);
    /** The figure rather than its base */
    const figureAt = (circle: number): Spot => {
      const [x, y] = circleAt(circle);
      return onPage([x, y - 20]);
    };
    function bringKind(kind: number, to: Spot) {
      expect(asks('onStartShouldSetResponderCapture', kindAt(kind))).toBe(false);
      expect(asks('onMoveShouldSetResponderCapture', kindAt(kind))).toBe(false); // Still a tap
      expect(asks('onMoveShouldSetResponderCapture', to)).toBe(true);
      finger('responderGrant', 'tray', to);
      finger('responderMove', 'tray', to);
    }
    const { measure } = (View as unknown as { prototype: { measure: jest.Mock } }).prototype;
    beforeEach(() => measure.mockImplementation(tell => tell(0, 0, 340, 560, left, top)));
    afterEach(() => measure.mockReset());

    it('should replace the piece a kind is carried to', () => {
      bringKind(1, figureAt(3));
      expect(screen.getByTestId('carried')).toBeTruthy();
      finger('responderRelease', 'tray', figureAt(3));
      expect(screen.queryByTestId('carried')).toBeNull();
      bringKind(1, figureAt(9)); // A third one
      expect(screen.queryByTestId('carried')).toBeNull();
      expect(onHint).toHaveBeenLastCalledWith('騎最多帶 2 顆');
      finger('responderRelease', 'tray', figureAt(9));
      expect(broughtNow()).toEqual({ ...OFFERED, 3: 1 });
    });

    it('should change nothing when it is let go anywhere else', () => {
      bringKind(1, onPage([5, 5]));
      finger('responderRelease', 'tray', onPage([5, 5]));
      bringKind(1, figureAt(3));
      finger('responderTerminate', 'tray', figureAt(3));
      expect(screen.queryByTestId('carried')).toBeNull();
      expect(broughtNow()).toEqual(OFFERED);
    });
  });

  it('should carry a piece to another circle, or change places with who stands there', () => {
    carry(9, 0);
    carry(1, 3);
    const { 9: general, 1: elephant, 3: soldier, ...others } = OFFERED;
    expect(broughtNow()).toEqual({ ...others, 0: general, 3: elephant, 1: soldier });
  });

  it('should move the piece that was tapped to the circle that is tapped next', () => {
    tap(9);
    tap(11);
    tap(6); // Nobody is chosen any more
    const { 9: general, ...others } = OFFERED;
    expect(broughtNow()).toEqual({ ...others, 11: general });
  });

  it('should leave a piece that is let go beside the circles', () => {
    finger('responderGrant', 'line-up', circleAt(9));
    finger('responderMove', 'line-up', [5, 5]);
    finger('responderRelease', 'line-up', [5, 5]);
    finger('responderGrant', 'line-up', circleAt(9));
    finger('responderMove', 'line-up', circleAt(0));
    finger('responderTerminate', 'line-up', circleAt(0));
    finger('responderRelease', 'line-up', circleAt(0));
    expect(broughtNow()).toEqual(OFFERED);
  });

  it('should offer other teams, and remember the one that was brought', () => {
    fireEvent.press(screen.getByText('換一組'));
    const brought = broughtNow();
    expect(brought).toEqual(Object.fromEntries(TEAMS[1]));
    screen.unmount();
    render(board({ state: start }));
    expect(broughtNow()).toEqual(brought);
  });

  it('should leave everything where it is while the others choose, and let nobody press', () => {
    const brought = broughtNow();
    const look = () => screen.getAllByTestId(/^(arena|member-.)$/).map(one => one.props.style);
    const before = look();
    const team = onAction.mock.calls[0][0];
    screen.rerender(board({ state: engine.apply(start, 0, team), player: null }));
    expect(onHint).toHaveBeenLastCalledWith('等別人排好');
    expect(look()).toEqual(before);
    fireEvent.press(screen.getByText('換一組'));
    fireEvent.press(screen.getByText('開戰'));
    pressKind(1);
    carry(9, 0);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(look()).toEqual(before);
    expect(brought).toEqual(OFFERED);
  });

  it('should open from the own part to the whole arena, and wait with the first pull', () => {
    screen.rerender(board({ state: ready }));
    drag(ready.spots[0]!, [0, 60])();
    expect(onAction).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(600);
    });
    drag(ready.spots[0]!, [0, 60])();
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

it.each([
  [340, 560, false],
  [300, 390, false],
  [600, 610, false],
  [650, 393, true],
  [564, 269, true],
])('should begin to open with every piece where it was, at %s x %s', (width, height, turned) => {
  const { sandWidth, sandHeight } = splitForChoosing(width, height, turned);
  const own = layoutOfOwnPart(sandWidth, sandHeight);
  const whole = layoutFor(width, height, 3, 0);
  const { scale, translateX, translateY } = zoomToOwnPart(width, height, turned, whole);
  expect(whole.unit * scale).toBeCloseTo(own.unit);
  CIRCLES.forEach(spot => {
    const [x, y] = whole.toScreen(spot);
    const [ownX, ownY] = own.toScreen(spot);
    expect(width / 2 + (x - width / 2) * scale + translateX).toBeCloseTo(ownX);
    expect(height / 2 + (y - height / 2) * scale + translateY).toBeCloseTo(ownY);
  });
});

describe('With the phone turned', () => {
  const LOW = { width: 650, height: 393, isSideways: true };
  const { sandWidth, sandHeight, trayHeight } = splitForChoosing(LOW.width, LOW.height, true);

  it.each([269, 320, 360, 393, 430])(
    'should cut nobody off and leave room to pull, at %s',
    height => {
      const { unit, fullPull, toScreen } = layoutFor(LOW.width, height, 3, 0);
      // Nothing is drawn above the largest figure, not even at the far edge
      expect(toScreen([0, -ARENA])[1] - TALLEST * unit).toBeGreaterThanOrEqual(-0.001);
      const finger = toScreen([0, ARENA])[1] - TALLEST * GRIP * unit;
      expect(finger + fullPull * TILT).toBeLessThanOrEqual(height + 0.001);
      expect(fullPull).toBeGreaterThan(height < 320 ? 85 : 90);
    }
  );

  it.each([260, 269, 320, 360, 393])('should leave kinds that can be pressed, at %s', height => {
    const split = splitForChoosing(LOW.width, height, true);
    const kinds = split.kindHeight * UNITS.length + TRAY_GAP * (UNITS.length - 1);
    const rows = split.areButtonsStacked ? 2 : 1;
    expect(split.kindHeight).toBeGreaterThan(35);
    expect(COLUMN_EDGE * 2 + kinds + (split.buttonHeight + GAP) * rows).toBeCloseTo(height);
  });

  it('should shoot the same with the same part of a full pull', () => {
    const upright = layoutFor(SIZE.width, SIZE.height, 3, 0);
    const low = layoutFor(LOW.width, LOW.height, 3, 0);
    const shotWith = (props: Props, { toScreen, fullPull }: typeof low) => {
      const { unmount } = render(board(props));
      const [x, y] = toScreen(ready.spots[0]!);
      const to: Spot = [x + fullPull * 0.3, y + fullPull * 0.52 * TILT];
      finger('responderGrant', 'arena-board', [x, y]);
      finger('responderMove', 'arena-board', to);
      finger('responderRelease', 'arena-board', to);
      unmount();
      return onAction.mock.calls.pop()[0];
    };
    expect(low.fullPull).toBeLessThan(upright.fullPull);
    expect(shotWith(LOW, low)).toEqual(shotWith({}, upright));
  });

  it('should let go of a pull without a shot when it is turned', () => {
    render(board({}));
    const letGo = drag(ready.spots[0]!, [0, 60]);
    screen.rerender(board(LOW));
    expect(screen.queryByTestId('aim')).toBeNull();
    finger('responderMove', 'arena-board', [200, 200]);
    letGo();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('should go on with a shot when it is turned', () => {
    render(board({}));
    const next = engine.apply(ready, 0, { piece: 1, dx: -110, dy: -165 });
    screen.rerender(board({ state: next, player: null }));
    act(() => {
      jest.advanceTimersByTime(300);
    });
    screen.rerender(board({ ...LOW, state: next, player: null }));
    expect(screen.queryByTestId('piece-0')).toBeNull(); // Still on its way
    act(() => {
      jest.advanceTimersByTime(6000);
    });
    expect(screen.getByTestId('piece-0')).toBeTruthy();
  });

  it('should keep the chosen pieces, and take a kind from the column beside the sand', () => {
    const suggestion = engine.legalActions(start, 0)[0];
    const { measure } = (View as unknown as { prototype: { measure: jest.Mock } }).prototype;
    measure.mockImplementation(tell => tell(0, 0, LOW.width, LOW.height, 0, 0));
    render(board({ state: start, suggestion }));
    tap(3); // 卒
    pressKind(1);
    screen.rerender(board({ ...LOW, state: start, suggestion }));

    // The third one down, 象, to where 騎 stands
    const from: Spot = [LOW.width - 30, COLUMN_EDGE + trayHeight / 2];
    const [x, y] = layoutOfOwnPart(sandWidth, sandHeight).toScreen(CIRCLES[4]);
    const { props } = screen.getByTestId('tray');
    const event = (at: Spot) => ({ nativeEvent: { pageX: at[0], pageY: at[1] } });
    props.onStartShouldSetResponderCapture(event(from));
    expect(props.onMoveShouldSetResponderCapture(event([x, y - 20]))).toBe(true);
    finger('responderGrant', 'tray', [x, y - 20]);
    finger('responderRelease', 'tray', [x, y - 20]);
    measure.mockReset();
    expect(broughtNow()).toEqual({ ...Object.fromEntries(TEAMS[0]), 3: 1, 4: 2 });
  });
});

describe('Shooting', () => {
  /** Where our 將 stands */
  const OWN = ready.spots[0]!;

  it('should shoot the way opposite to the pull, and say what the piece can do', () => {
    render(board({}));
    expect(onHint).toHaveBeenLastCalledWith('按住棋子往後拉');
    const letGo = drag(OWN, [0, 60]);
    expect(screen.getByTestId('aim')).toBeTruthy();
    expect(onHint).toHaveBeenLastCalledWith('撞出別人，再彈一次');
    letGo();
    const shot: Shot = onAction.mock.calls[0][0];
    expect([shot.piece, shot.dx]).toEqual([0, 0]);
    expect(shot.dy).toBeLessThan(-80);
    expect(shot.dy).toBeGreaterThan(-160);
    expect(screen.queryByTestId('aim')).toBeNull();
  });

  it('should pull no further than a full pull, and turn with the viewer', () => {
    const state: State = { ...ready, turn: 1 };
    render(board({ state, player: 1, viewer: 1 }));
    drag(state.spots[5]!, [0, 900], 1)();
    const shot = onAction.mock.calls[0][0];
    expect(shot.piece).toBe(5);
    expect(engine.isAllowed!(state, 1, shot)).toBe(true);
    expect(Math.hypot(shot.dx, shot.dy)).toBeGreaterThan(195);
  });

  it('should not shoot after a short pull, from an empty place, or with a rival’s piece', () => {
    render(board({}));
    const letGo = drag(OWN, [2, 3]);
    expect(onHint).toHaveBeenLastCalledWith('往後拉，再放開');
    letGo();
    drag([0, -300], [0, 80])();
    drag(ready.spots[5]!, [0, 80])();
    drag(OWN, [0, 80]);
    finger('responderTerminate', 'arena-board', [0, 0]);
    finger('responderRelease', 'arena-board', [0, 0]);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('should leave the pieces alone while it is not their turn', () => {
    render(board({ player: null }));
    drag(OWN, [0, 80])();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('should show a suggestion on the piece itself', () => {
    const suggestion: Action = { piece: 3, dx: 0, dy: -120 };
    render(board({ suggestion }));
    expect(screen.getByTestId('suggested-3')).toBeTruthy();
  });

  it.each([1, 3])('should show the shot of piece %s, and then where everybody is', piece => {
    render(board({}));
    const next = engine.apply(ready, 0, { piece, dx: -110, dy: -165 });
    screen.rerender(board({ state: next, player: null }));
    expect(screen.queryByTestId('piece-0')).toBeNull(); // On its way
    act(() => {
      jest.advanceTimersByTime(6000);
    });
    expect(screen.getByTestId('piece-0')).toBeTruthy();
    screen.rerender(board({})); // Undo is not shown again
    expect(screen.getByTestId('piece-0')).toBeTruthy();
  });

  it('should wind up again for somebody else’s shot after ours was taken back', () => {
    const shot: Action = { piece: 1, dx: -110, dy: -165 };
    const next = engine.apply(ready, 0, shot);
    const byHand = game.showingOf!(ready, 0, shot, true).ms;
    /** Whether the pieces are at rest as soon as they are after a pull by hand */
    const isQuick = () => {
      screen.rerender(board({ state: next, player: null }));
      act(() => {
        jest.advanceTimersByTime(byHand + 100);
      });
      return screen.queryByTestId('piece-0') !== null;
    };
    render(board({}));
    drag(OWN, [0, 60])();
    expect(isQuick()).toBe(true);
    screen.rerender(board({ player: null }));
    expect(isQuick()).toBe(false);
  });

  it('should show every shot again after any number of undos', () => {
    const shoot = (from: State): State =>
      engine.apply(from, from.turn, engine.legalActions(from, from.turn)[0]);
    const isOnItsWay = () => screen.queryAllByTestId(/^piece-/).length === 0;
    const after = [ready];
    while (after.length < 6) after.push(shoot(after[after.length - 1]));
    expect(engine.result(after[5])).toBeNull();
    const show = (step: number) => screen.rerender(board({ state: after[step], player: null }));
    /** From the shot after so many to the last one, each seen from its beginning to its end */
    const playFrom = (first: number, to: number) => {
      for (let step = first; step <= to; step++) {
        show(step);
        expect([step, isOnItsWay()]).toEqual([step, true]);
        act(() => {
          jest.advanceTimersByTime(8000);
        });
        expect([step, isOnItsWay()]).toEqual([step, false]);
      }
    };
    const undoTo = (step: number) => {
      show(step);
      expect(isOnItsWay()).toBe(false);
    };
    render(board({ player: null }));
    playFrom(1, 1);
    undoTo(0); // Ours alone, with a friend or before the computers have answered
    playFrom(1, 3);
    undoTo(0); // Along with what two computers answered
    playFrom(1, 5);
    undoTo(3); // One after the other
    undoTo(1);
    playFrom(2, 5);
  });
});

describe('How an action is told', () => {
  const alone = (places: Record<number, Spot>): State => ({
    ...ready,
    round: 2,
    count: 3,
    spots: ready.spots.map((_, piece) => places[piece] ?? null),
  });
  const tell = (places: Record<number, Spot>, shot: Shot) =>
    game.describeAction(alone(places), 0, shot);

  it('should say who fell', () => {
    const shot = { piece: 0, dx: 200, dy: 0 };
    expect(tell({ 0: [0, 0], 5: [800, 0], 6: [0, 500] }, shot)).toEqual({
      text: '撞出1顆',
      sound: 'capture',
    });
    expect(tell({ 0: [800, 0], 5: [0, 0] }, shot).text).toBe('自己掉了');
    expect(tell({ 0: [0, 0], 7: [500, 0] }, { ...shot, dx: 130 }).text).toBe('將撞一下');
    expect(tell({ 0: [0, 0], 7: [0, 500] }, { ...shot, dx: 130 }).text).toBe('將沒撞到');
  });

  it('should be heard when it hits, and take less time after a pull by hand', () => {
    const state = alone({ 0: [0, 0], 5: [800, 0], 6: [0, 500] });
    const shot = { piece: 0, dx: 200, dy: 0 };
    const [far, near] = [false, true].map(isByHand => game.showingOf!(state, 0, shot, isByHand));
    expect(near.ms).toBeLessThan(far.ms);
    expect(far.sounds.map(({ sound }) => sound)).toEqual(['move', 'capture']);
    expect(far.sounds.every(({ at }) => at > 400 && at < far.ms)).toBe(true);
  });
});

it('should draw its picture for the menu', () => {
  render(<Emblem size={56} />);
  expect(screen.getByTestId('emblem')).toBeTruthy();
});
