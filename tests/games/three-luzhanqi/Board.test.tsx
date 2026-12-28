import React from 'react';
import { Animated } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import armyChess from '../../../src/games/three-luzhanqi';
import { ArmyAction, ArmyState, engine } from '../../../src/games/three-luzhanqi/engine';
import { nodeAt } from '../../../src/games/three-luzhanqi/map';
import { isLayoutLegal } from '../../../src/games/three-luzhanqi/pieces';
import { BoardProps } from '../../../src/games/types';
import { createRandom } from '../checkGame';
import { placed, startedGame } from './helpers';

jest.useFakeTimers();
const { Board, Emblem } = armyChess;
const PlayerDetail = armyChess.PlayerDetail!;

type Props = BoardProps<ArmyState, ArmyAction>;
function show(state: ArmyState, props: Partial<Props> = {}) {
  const onAction = jest.fn();
  const onHint = jest.fn();
  const element = (next: ArmyState, more: Partial<Props> = {}) => (
    <Board
      state={engine.viewFor(next, 0)}
      player={0}
      recent={[]}
      suggestion={null}
      width={340}
      height={600}
      onAction={onAction}
      onHint={onHint}
      {...props}
      {...more}
    />
  );
  const { rerender } = render(element(state));
  return {
    onAction,
    onHint,
    update: (next: ArmyState, more?: Partial<Props>) => {
      rerender(element(next, more));
      act(() => {
        jest.advanceTimersByTime(1000);
      });
    },
  };
}
const press = (node: number) => fireEvent.press(screen.getByTestId(`cell-${node}`));
const label = (node: number) => screen.getByTestId(`cell-${node}`).props.accessibilityLabel;
const POSITION = {
  '0:5,1': 'F',
  '0:4,1': 'M',
  '0:5,3': '6',
  '0:0,4': '3',
  '1:5,1': 'F',
  '1:3,2': '8',
  '1:0,0': '4',
  '2:5,1': 'F',
  '2:3,2': '8',
};

describe('Setting up on the board', () => {
  const start = engine.start(3, createRandom(3));

  it('should offer another setup, and begin with the one shown', () => {
    const { onAction } = show(start);
    fireEvent.press(screen.getByText('開戰'));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'setup', layout: start.offers[0][0] });
    fireEvent.press(screen.getByText('換一種'));
    fireEvent.press(screen.getByText('開戰'));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'setup', layout: start.offers[0][1] });
  });

  it('should exchange two pieces, and say why some cannot be exchanged', () => {
    const { onAction, onHint } = show(start);
    const [first, second] = [label(0), label(1)];
    press(0);
    expect(screen.getByTestId('picked-up')).toBeTruthy();
    press(1);
    expect(label(0).split('，')[1]).toBe(second.split('，')[1]);
    expect(label(1).split('，')[1]).toBe(first.split('，')[1]);

    const flag = [26, 28].find(node => label(node).includes('軍旗'))!;
    press(flag);
    expect(screen.getAllByTestId(/^target-/)).toHaveLength(1); // The other headquarters
    press(0);
    expect(onHint).toHaveBeenLastCalledWith('軍旗只能放大本營');
    press(0);
    press(0); // Put down again
    press(6); // A camp stays empty
    press(30); // Somebody else's
    expect(screen.queryByTestId('picked-up')).toBeNull();

    fireEvent.press(screen.getByText('開戰'));
    const { layout } = onAction.mock.calls[0][0];
    expect(isLayoutLegal(layout)).toBe(true);
    expect(layout).not.toBe(start.offers[0][0]);
  });

  it('should take over a suggested setup', () => {
    const suggestion: ArmyAction = { type: 'setup', layout: start.offers[0][3] };
    const { onAction } = show(start, { suggestion });
    fireEvent.press(screen.getByText('開戰'));
    expect(onAction).toHaveBeenCalledWith(suggestion);
  });

  it('should have nothing left to press once ready, or for somebody who watches', () => {
    show(engine.apply(start, 0, engine.legalActions(start, 0)[0]));
    expect(screen.queryByText('開戰')).toBeNull();
    screen.unmount();
    show(start, { player: null });
    expect(screen.queryByText('開戰')).toBeNull();
  });
});

describe('Playing on the board', () => {
  const from = nodeAt(0, 0, 4);
  const rival = nodeAt(1, 0, 0);

  it('should mark where a piece can go and what it can attack, and play it', () => {
    const { onAction } = show(placed(POSITION));
    press(from);
    const marked = screen.getAllByTestId(/^target-/).map(mark => mark.props.testID);
    const legal = engine
      .legalActions(placed(POSITION), 0)
      .flatMap(action => (action.type === 'move' && action.from === from ? [action.to] : []));
    expect(marked).toEqual(legal.sort((a, b) => a - b).map(node => `target-${node}`));
    expect(label(rival)).toContain('可以攻擊');
    expect(label(nodeAt(0, 0, 3))).toContain('走得到');
    press(rival);
    expect(onAction).toHaveBeenCalledWith({ type: 'move', from, to: rival });
  });

  it('should put a piece down again', () => {
    const { onAction } = show(placed(POSITION));
    press(from);
    press(from);
    expect(screen.queryByTestId('picked-up')).toBeNull();
    press(from);
    press(nodeAt(0, 2, 2)); // Empty and out of reach
    expect(screen.queryByTestId('picked-up')).toBeNull();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('should say why a piece stays where it is', () => {
    const { onHint } = show(placed(POSITION));
    press(nodeAt(0, 4, 1));
    expect(onHint).toHaveBeenLastCalledWith('地雷不能走');
    press(nodeAt(0, 5, 3));
    expect(onHint).toHaveBeenLastCalledWith('在大本營裡不能走');
    expect(screen.queryByTestId('picked-up')).toBeNull();
  });

  it('should let go of a piece once the side of that headquarters is out', () => {
    const base = nodeAt(1, 5, 3);
    const state = placed({ ...POSITION, [`0@${base}`]: '5' });
    const { onHint, update } = show(state);
    press(base);
    expect(onHint).toHaveBeenLastCalledWith('在大本營裡不能走');
    update({ ...state, board: [...state.board], out: [false, true, false] });
    press(base);
    expect(screen.getByTestId('picked-up')).toBeTruthy();
    expect(label(nodeAt(1, 4, 3))).toContain('走得到');
  });

  it('should look at a rival piece without picking it up', () => {
    const { onAction, onHint } = show(startedGame(2));
    press(30);
    expect(onHint).toHaveBeenLastCalledWith('沒動過');
    expect(screen.getByTestId('looked-at')).toBeTruthy();
    expect(screen.queryByTestId('picked-up')).toBeNull();
    expect(screen.queryAllByTestId(/^target-/)).toEqual([]);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('should never write what a hidden piece is, not even for a screen reader', () => {
    show(startedGame(2));
    for (let node = 30; node < 90; node++) expect(label(node)).toMatch(/的棋|空的/);
  });

  it('should turn towards the player whose phone it is, also while they wait', () => {
    const top = (node: number) => {
      const styles = screen.getByTestId(`cell-${node}`).props.style.flat();
      return styles.find((style: { top?: number }) => style.top !== undefined).top;
    };
    show(placed(POSITION), { player: null, viewer: 1 });
    expect(top(nodeAt(1, 5, 0))).toBeGreaterThan(top(nodeAt(0, 5, 0)));
    screen.unmount();
    show(placed(POSITION), { player: null, viewer: null });
    expect(top(nodeAt(0, 5, 0))).toBeGreaterThan(top(nodeAt(1, 5, 0)));
  });

  it('should slide a piece that moves, but not when only the size of the board changes', () => {
    const before = placed(POSITION);
    const { update } = show(before);
    const timing = jest.spyOn(Animated, 'timing');
    update(before, { height: 500 });
    update(before, { width: 300 });
    update(before, { width: 340, height: 600 });
    expect(timing).not.toHaveBeenCalled();
    update(engine.apply(before, 0, { type: 'move', from, to: nodeAt(0, 0, 3) }));
    expect(timing).toHaveBeenCalled();
    timing.mockRestore();
  });

  it('should ignore presses while somebody else plays', () => {
    const { onHint } = show(placed(POSITION), { player: null });
    onHint.mockClear();
    press(from);
    expect(screen.queryByTestId('picked-up')).toBeNull();
    expect(onHint).not.toHaveBeenCalled();
  });

  it('should mark a suggestion and the latest actions', () => {
    const action: ArmyAction = { type: 'move', from, to: rival };
    show(placed(POSITION), { suggestion: action, recent: [{ player: 1, action }] });
    expect(screen.getAllByTestId(/^suggested-/)).toHaveLength(2);
    expect(screen.getByTestId(`last-action-${rival}`)).toBeTruthy();
  });

  it('should show each outcome of a clash, and stay put when it is measured again', () => {
    for (const attacker of ['3', '4', '5']) {
      const before = placed({ ...POSITION, '0:0,4': attacker });
      const { update } = show(before);
      const after = engine.apply(before, 0, { type: 'move', from, to: rival });
      update(after);
      update(after, { width: 300, height: 330 });
      expect(label(from)).toContain('空的');
      const left = after.board[rival] < 0 ? '空的' : attacker === '3' ? '師長' : '紅方的棋';
      expect(label(rival)).toContain(left);
      screen.unmount();
    }
  });

  it('should show a clash when it is fought, again after an undo, but not when an undo ends there', () => {
    const before = placed({ ...POSITION, '0:0,4': '3' });
    const clash = engine.apply(before, 0, { type: 'move', from, to: rival });
    const next = engine.legalActions(clash, clash.turn).find(action => {
      const { clashes } = engine.apply(clash, clash.turn, action);
      return clashes.length === clash.clashes.length;
    })!;
    const quiet = engine.apply(clash, clash.turn, next);
    const { update } = show(before);
    const fallen = () => screen.queryAllByTestId(/^fallen-/).length;
    update(clash);
    expect(fallen()).toBeGreaterThan(0);
    update(quiet);
    expect(fallen()).toBe(0);
    update(clash);
    expect(fallen()).toBe(0);
    update(before);
    update(clash);
    expect(fallen()).toBeGreaterThan(0);
  });
});

describe('Pictures and words', () => {
  it('should list what a side took and lost, keeping secrets', () => {
    const before = placed({ ...POSITION, '0:0,4': '4' });
    const state = engine.apply(before, 0, {
      type: 'move',
      from: nodeAt(0, 0, 4),
      to: nodeAt(1, 0, 0),
    });
    render(<PlayerDetail state={engine.viewFor(state, 0)} player={0} />);
    expect(screen.getByText('吃了 1')).toBeTruthy();
    expect(screen.getByText('旅長')).toBeTruthy();
    expect(screen.getByText('紅')).toBeTruthy(); // Its back only
  });

  it('should count clashes a side did not start, too', () => {
    const before = placed({ ...POSITION, '0:0,4': '5' });
    const move: ArmyAction = { type: 'move', from: nodeAt(0, 0, 4), to: nodeAt(1, 0, 0) };
    const state = engine.apply(before, 0, move);
    render(<PlayerDetail state={engine.viewFor(state, 0)} player={1} />);
    expect(screen.getByText('吃了 1')).toBeTruthy();
    expect(screen.getByText('被吃 0')).toBeTruthy();
  });

  it('should draw a picture for the menu', () => {
    render(<Emblem size={56} />);
    expect(screen.getByText('司令')).toBeTruthy();
  });
});

describe('The board for two', () => {
  const start = engine.start(2, createRandom(3));
  const styleOf = (node: number) =>
    Object.assign({}, ...screen.getByTestId(`cell-${node}`).props.style.flat());

  it('should set up and play with one rival', () => {
    const { onAction, update } = show(start);
    expect(screen.getAllByText('山界')).toHaveLength(2);
    fireEvent.press(screen.getByText('換一種'));
    fireEvent.press(screen.getByText('開戰'));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'setup', layout: start.offers[0][1] });
    const state = placed({ '0:5,1': 'F', '0:0,2': '3', '1:5,1': 'F', '1:0,2': '4' }, 0, 2);
    update(state);
    press(nodeAt(0, 0, 2));
    expect(label(nodeAt(1, 0, 2))).toContain('可以攻擊');
    press(nodeAt(1, 0, 2));
    const action: ArmyAction = { type: 'move', from: nodeAt(0, 0, 2), to: nodeAt(1, 0, 2) };
    expect(onAction).toHaveBeenLastCalledWith(action);
    update(engine.apply(state, 0, action));
    expect(label(nodeAt(1, 0, 2))).toContain('師長');
  });

  it('should have the player whose phone it is at the bottom, on either side', () => {
    for (const viewer of [0, 1]) {
      show(startedGame(2, 2), { player: null, viewer });
      const [own, far] = [nodeAt(viewer, 5, 0), nodeAt(1 - viewer, 5, 0)];
      expect(styleOf(own).top).toBeGreaterThan(styleOf(far).top);
      expect(styleOf(own).left).toBeLessThan(styleOf(far).left); // Each from its own left
      screen.unmount();
    }
  });

  it('should stay upright on a wide screen', () => {
    show(startedGame(2, 2), { width: 1000, height: 640 });
    expect(styleOf(nodeAt(0, 0, 4)).left).toBeLessThan(640);
    expect(styleOf(nodeAt(0, 0, 0)).height).toBeGreaterThan(40);
  });

  it('should leave the headquarters as they are when the game is over', () => {
    const before = placed(
      { '0:5,1': 'F', [`0@${nodeAt(1, 4, 1)}`]: '8', '1:5,1': 'F', '1:3,2': '8' },
      0,
      2
    );
    const { update } = show(before);
    const drawn = () =>
      JSON.stringify(screen.toJSON()).split('"borderColor":"#5B3516","backgroundColor":"#8C5A2B"')
        .length - 1;
    expect(drawn()).toBe(4);
    const action: ArmyAction = { type: 'move', from: nodeAt(1, 4, 1), to: nodeAt(1, 5, 1) };
    update(engine.apply(before, 0, action));
    expect(drawn()).toBe(4);
  });
});
