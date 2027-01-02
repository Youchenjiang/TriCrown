/**
 * The screens for playing with another phone, over real connections. The other phone is played
 * by the test, through the same room functions.
 */

import React from 'react';
import net from 'net';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BackHandler, Linking, NativeModules } from 'react-native';
import App from '../../App';
import { createArrangedMatch } from '../../src/core/BoardGenerator';
import { executeAction } from '../../src/core/GameEngine';
import { GAME_MODES } from '../../src/core/GameModes';
import { toPublicPositions, withPlainIds } from '../../src/core/PublicView';
import { Action, Match } from '../../src/core/types';
import { createNetwork } from '../../src/net/network';
import { HostedRoom, JoinedRoom, ROOM_PORTS, hostRoom, joinRoom } from '../../src/net/room';
import { NO_CHEAT, useGameStore } from '../../src/store/gameStore';
import { useOnlineStore } from '../../src/store/onlineStore';
import { gameToText } from '../../src/store/pastGames';
import { useScores } from '../../src/store/scoreStore';
import { lastCapture } from '../helpers/lastCapture';

const network = createNetwork(net as never, async () => []);
const game = () => useGameStore.getState();
const noWifiOnce = () =>
  jest
    .requireMock('expo-network')
    .getIpAddressAsync.mockImplementationOnce(() => Promise.resolve('0.0.0.0'));
/** What the phone says of its connections, besides the Wi-Fi */
const connected = (listed: string) => {
  NativeModules.TcpSockets = { getAddresses: () => Promise.resolve(listed) };
};
const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());

let guest: JoinedRoom | null = null;
let host: HostedRoom | null = null;
const lost = jest.fn();

// What comes over the network changes the screen at any moment, not only inside `act`
const report = console.error;
jest.spyOn(console, 'error').mockImplementation((...all) => {
  if (!String(all[0]).includes('not wrapped in act')) report(...all);
});

beforeEach(() => {
  useGameStore.setState({
    others: ['guest', 'empty'],
    teamsUp: false,
    cheats: false,
    cheat: NO_CHEAT,
    sounds: true,
    vibrates: true,
    pace: 'normal',
    introducedModeIds: ['three-kingdoms', 'classic'],
    match: null,
    history: [],
    records: {},
    pastGames: [],
    error: null,
  });
});
afterEach(async () => {
  guest?.leave();
  host?.close();
  guest = host = null;
  delete NativeModules.TcpSockets;
  act(() => useOnlineStore.getState().leave());
  shown?.unmount();
  await new Promise(resolve => setTimeout(resolve, 30));
});

let shown: ReturnType<typeof render> | null = null;
async function openApp() {
  shown = render(<App />);
  await act(async () => {});
}

async function openRoom() {
  await openApp();
  fireEvent.press(screen.getByText('暗棋'));
  fireEvent.press(screen.getByText('開始'));
}

/** The app opened a room and this comes in as the other phone */
async function comeIn() {
  await openRoom();
  await see('還沒來');
  // The first player is picked by chance; here it is always the person
  jest.spyOn(Math, 'random').mockReturnValue(0.1);
  guest = joinRoom({
    network,
    address: '127.0.0.1',
    onWelcome: () => {},
    onSeats: () => {},
    onMessage: () => {},
    onLost: lost,
    onEnd: lost,
  });
  await waitFor(() => expect(screen.getByTestId('cell-31')).toBeTruthy());
  (Math.random as jest.Mock).mockRestore();
}

const tap = (index: number) => fireEvent.press(screen.getByTestId(`cell-${index}`));
const flipHere = () => {
  if (game().match!.currentPlayerIndex !== 0) act(() => void game().playFor(1, FLIP_LAST));
  tap(0);
};
const FLIP_LAST: Action = { type: 'flip', pieceIndex: 31 };

describe('Opening a room', () => {
  it('should begin with the choice of a seat', async () => {
    useGameStore.setState({ others: ['easy', 'hard'] });
    await openApp();
    fireEvent.press(screen.getByText('暗棋'));
    fireEvent.press(screen.getByLabelText('左邊：電腦簡單'));
    fireEvent.press(screen.getByLabelText('別支手機'));
    expect(game().others).toEqual(['guest', 'hard']);
    // Anybody can sit beside them, on this phone or on a third one
    fireEvent.press(screen.getByLabelText('右邊：電腦困難'));
    fireEvent.press(screen.getAllByLabelText('別支手機')[0]);
    expect(game().others).toEqual(['guest', 'guest']);
    expect(screen.queryByText('更多')).toBeNull();
  });

  it('should show its number, and close it again', async () => {
    await openRoom();
    await see('還沒來');
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('127.0.0.1')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('取消'));
    expect(screen.getByLabelText('左邊：別支手機')).toBeTruthy();
    expect(useOnlineStore.getState().stage).toBe('lobby');
  });

  it('should say what is missing, and try again', async () => {
    noWifiOnce();
    await openRoom();
    await see('先連上 Wi-Fi 或打開熱點');
    expect(screen.getByText('請其中一人開熱點，其他人連上去')).toBeTruthy();
    expect(screen.getByText('棋局只在手機之間傳，不用流量')).toBeTruthy();
    fireEvent.press(screen.getByText('再試一次'));
    await see('還沒來');
    expect(screen.queryByText('請其中一人開熱點，其他人連上去')).toBeNull();
  });

  it('should be found at the address of the hotspot on the phone that shares it', async () => {
    noWifiOnce();
    connected('rmnet_data0 10.61.7.2 far\nwlan0 192.168.43.1 shared\n');
    await openRoom();
    await see('還沒來');
    expect(screen.getByLabelText('房號 1')).toBeTruthy();
    expect(screen.getByText('192.168.43.1')).toBeTruthy();
    expect(screen.queryByText('連熱點的手機')).toBeNull();
  });

  it('should say which number is for whom when it is on a Wi-Fi as well', async () => {
    connected('wlan0 127.0.0.1 joined\nap0 192.168.210.77 shared\n');
    await openRoom();
    await see('還沒來');
    expect(screen.getByLabelText('連 Wi-Fi 的手機：房號 1')).toBeTruthy();
    expect(screen.getByLabelText('連熱點的手機：房號 77')).toBeTruthy();
  });

  it('should show one number when it is the same for everybody', async () => {
    connected('wlan0 127.0.0.1 joined\nap0 192.168.210.1 shared\n');
    await openRoom();
    await see('還沒來');
    expect(screen.getByLabelText('房號 1')).toBeTruthy();
    expect(screen.getByText('127.0.0.1\n192.168.210.1')).toBeTruthy();
  });

  it('should open as before when the phone cannot tell its connections', async () => {
    NativeModules.TcpSockets = { getAddresses: () => Promise.reject(new Error('No')) };
    await openRoom();
    await see('還沒來');
    expect(screen.getByLabelText('房號 1')).toBeTruthy();
  });

  it('should show one code for the cameras of the others, whichever network they are on', async () => {
    noWifiOnce();
    connected('wlan0 192.168.1.7 joined\nap0 192.168.210.77 shared\n');
    await openRoom();
    await see('還沒來');
    expect(screen.getByLabelText('加入房間的二維碼')).toBeTruthy();
    expect(screen.getByText('連好後，用手機相機掃也能加入')).toBeTruthy();
  });

  it('should show no code for an address that no phone would take from one', async () => {
    await openRoom(); // At 127.0.0.1
    await see('還沒來');
    expect(screen.queryByLabelText('加入房間的二維碼')).toBeNull();
    expect(screen.queryByText('連好後，用手機相機掃也能加入')).toBeNull();
  });

  it('should tell what the system said when it cannot be opened', async () => {
    const others = ROOM_PORTS.map(port => net.createServer().listen(port, '0.0.0.0'));
    await openRoom();
    await see('開不了房，再試一次');
    expect(screen.getByText('EADDRINUSE')).toBeTruthy();

    await Promise.all(others.map(other => new Promise(resolve => other.close(resolve))));
    fireEvent.press(screen.getByText('再試一次'));
    await see('還沒來');
    expect(screen.queryByText('EADDRINUSE')).toBeNull();
  });

  it('should still be in sight after Android drew the app anew', async () => {
    await openRoom();
    await see('還沒來');
    shown!.unmount();
    await openApp();
    await see('還沒來');
    fireEvent.press(screen.getByLabelText('取消'));
    expect(useOnlineStore.getState().stage).toBe('lobby');
    shown!.unmount();
    await openApp();
    expect(screen.queryByText('還沒來')).toBeNull();
  });

  it('should start by itself, take turns, and leave out what is not for two phones', async () => {
    await comeIn();
    ['悔棋', '提示', '重來'].forEach(label => expect(screen.queryByLabelText(label)).toBeNull());
    flipHere();
    await see('對手在想…');
    const turn = game().match!.turnCount;
    tap(1);
    expect(game().match!.turnCount).toBe(turn);

    guest!.send({
      kind: 'action',
      game: 1,
      turn,
      action: { type: 'flip', pieceIndex: 2 },
    });
    await waitFor(() => expect(game().match!.turnCount).toBe(turn! + 1));
    expect(screen.queryByText('對手在想…')).toBeNull();
  });

  it('should tell the score when the second game begins, not when the first ends', async () => {
    await comeIn();
    expect(screen.queryByTestId('round-banner')).toBeNull();
    act(() => useGameStore.setState({ match: lastCapture() }));
    act(() => game().capturePiece(0, 1));
    await waitFor(() => expect(useScores.getState().room).not.toBeNull());
    expect(screen.queryByTestId('round-banner')).toBeNull();
    guest!.send({ kind: 'again', game: 1 });
    act(() => useOnlineStore.getState().again());
    await see('第 2 局');
  });

  it('should ask before leaving, and keep the own game that was not finished', async () => {
    const own = createArrangedMatch(GAME_MODES.classic, { firstPlayer: 0, ownColor: null });
    useGameStore.setState({ match: own, seats: ['you', 'normal'] });
    await comeIn();
    fireEvent.press(screen.getByLabelText('選單'));
    fireEvent.press(screen.getByText('留下'));
    expect(screen.getByTestId('cell-0')).toBeTruthy();

    const listeners = (BackHandler as unknown as { mockPressBack?: () => void }).mockPressBack;
    if (listeners) act(() => listeners());
    else fireEvent.press(screen.getByLabelText('選單'));
    fireEvent.press(screen.getByText('離開'));
    await see('暗棋');
    expect(game().match).toBe(own);
    await waitFor(() => expect(lost).toHaveBeenCalledWith('closed'));
  });

  it('should let the computer go on for someone who left', async () => {
    await comeIn();
    guest!.leave();
    await waitFor(() => expect(screen.getAllByText('對手離開了')).toHaveLength(2));
    fireEvent.press(screen.getByText('讓電腦接手'));
    expect(screen.queryAllByText('對手離開了')).toHaveLength(0);
    expect(game().seats).toEqual(['you', 'normal']);
    flipHere();
    await see('電腦在想…');
    await waitFor(() => expect(game().match!.currentPlayerIndex).toBe(0), { timeout: 4000 });
  });
});

describe('Coming from a QR code', () => {
  const LINK = 'https://youchenjiang.github.io/TriCrown/join#192.168.1.23';
  let scan: (url: string) => void;
  const join = jest.fn(() => Promise.resolve());
  const realJoin = useOnlineStore.getState().join;

  /** The app is opened by a link, or as usual */
  const openedBy = (url: string | null) =>
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(url);
  beforeEach(() => {
    join.mockClear();
    useOnlineStore.setState({ join });
    openedBy(null);
    jest.spyOn(Linking, 'addEventListener').mockImplementation((_, listener) => {
      scan = url => act(() => listener({ url }));
      return { remove: jest.fn() } as never;
    });
  });
  afterEach(() => {
    useOnlineStore.setState({ join: realJoin });
    openedBy(null);
  });

  it('should ask first, and then go in', async () => {
    openedBy(LINK);
    await openApp();
    await see('加入這個房間？');
    expect(screen.getByLabelText('房號 23')).toBeTruthy();
    expect(screen.getByText('192.168.1.23')).toBeTruthy();
    expect(join).not.toHaveBeenCalled();
    fireEvent.press(screen.getAllByText('加入').pop()!);
    expect(join).toHaveBeenCalledWith(['192.168.1.23']);
    expect(screen.queryByText('加入這個房間？')).toBeNull();
    expect(screen.getByLabelText('房號').props.value).toBe('192.168.1.23');
  });

  it('should try every address again, unless something else is typed', async () => {
    await openApp();
    scan('tricrown://join/192.168.1.23,10.1.2.77');
    expect(screen.getByLabelText('房號 23、77')).toBeTruthy();
    fireEvent.press(screen.getAllByText('加入').pop()!);
    fireEvent.press(screen.getByText('加入'));
    expect(join).toHaveBeenLastCalledWith(['192.168.1.23', '10.1.2.77']);
    fireEvent.changeText(screen.getByLabelText('房號'), '5');
    fireEvent.press(screen.getByText('加入'));
    expect(join).toHaveBeenLastCalledWith('5');
  });

  it('should stay where it is when nobody wants to go in', async () => {
    await openApp();
    fireEvent.press(screen.getByText('暗棋'));
    scan(LINK);
    fireEvent.press(screen.getByText('取消'));
    expect(screen.queryByText('加入這個房間？')).toBeNull();
    expect(screen.getByLabelText('左邊：別支手機')).toBeTruthy();
    expect(join).not.toHaveBeenCalled();
  });

  it('should go nowhere with a code that is not ours', async () => {
    await openApp();
    scan('https://youchenjiang.github.io/TriCrown/join#8.8.8.8');
    expect(screen.getByText('這個二維碼不能用')).toBeTruthy();
    expect(screen.queryByText('8.8.8.8')).toBeNull();
    fireEvent.press(screen.getByText('知道了'));
    expect(screen.queryByText('這個二維碼不能用')).toBeNull();
    expect(join).not.toHaveBeenCalled();
  });

  it('should say that it leaves the room it is in, and not ask again in there', async () => {
    await openRoom();
    await see('還沒來');
    scan(LINK);
    expect(screen.getByText('會離開現在的房間')).toBeTruthy();
    fireEvent.press(screen.getAllByText('取消').pop()!);
    await see('還沒來');
    // Android draws the app anew and tells the link once more
    openedBy(LINK);
    shown!.unmount();
    await openApp();
    await see('還沒來');
    expect(screen.queryByText('加入這個房間？')).toBeNull();
  });
});

describe('Going into a room', () => {
  const positions: Match[] = [];
  const show = (isWhole: boolean, number = 1) => {
    const shown = toPublicPositions(isWhole ? positions : positions.slice(-2));
    const match = shown[shown.length - 1];
    host!.send(1, {
      game: number,
      isWhole,
      turn: match.turnCount ?? 0,
      phones: [0, 1],
      players: ['guest', 'you'],
      text: gameToText({ match, history: shown.slice(0, -1) }),
    });
  };
  const received: unknown[] = [];

  async function goIn() {
    received.length = 0;
    positions.splice(
      0,
      positions.length,
      withPlainIds(createArrangedMatch(GAME_MODES.classic, { firstPlayer: 1, ownColor: null }))
    );
    host = await hostRoom({
      network,
      seatCount: 2,
      about: { gameId: 'dark-chess', gameVersion: 1 },
      onSeats: () => {},
      onArrive: () => show(true),
      onMessage: (_, data) => received.push(data),
      onLeave: () => received.push('left'),
    });
    await openApp();
    fireEvent.press(screen.getByText('加入'));
    fireEvent.changeText(screen.getByLabelText('房號'), '127,0,0,1');
    fireEvent.press(screen.getByText('加入'));
    await waitFor(() => expect(screen.getByTestId('cell-31')).toBeTruthy());
  }

  it('should tell about the hotspot while there is no network, before anything is typed', async () => {
    const { getIpAddressAsync } = jest.requireMock('expo-network');
    getIpAddressAsync.mockImplementation(() => Promise.resolve('0.0.0.0'));
    await openApp();
    fireEvent.press(screen.getByText('加入'));
    await see('請其中一人開熱點，其他人連上去');
    expect(screen.queryByText('手機都連同一個 Wi-Fi 或熱點')).toBeNull();
    getIpAddressAsync.mockImplementation(() => Promise.resolve('127.0.0.1'));
    await waitFor(() => expect(screen.getByText('手機都連同一個 Wi-Fi 或熱點')).toBeTruthy(), {
      timeout: 5000,
    });
    expect(screen.queryByText('請其中一人開熱點，其他人連上去')).toBeNull();
  });

  it('should ask the other phone, and show what it says', async () => {
    await goIn();
    tap(5);
    tap(6); // Not twice while the answer is on its way
    await waitFor(() => expect(received).toHaveLength(1));
    const action: Action = { type: 'flip', pieceIndex: 5 };
    expect(received).toEqual([{ kind: 'action', game: 1, turn: 0, action }]);
    expect(game().match!.turnCount ?? 0).toBe(0);

    positions.push(executeAction(positions[0], action));
    show(false);
    await see('對手在想…');
    expect(game().match!.board[5]).toEqual(positions[1].board[5]);
    expect(game().history).toHaveLength(1);
  });

  it('should say when the connection is gone, and that the room is closed', async () => {
    await goIn();
    host!.close();
    await waitFor(() => expect(screen.getAllByText('對手離開了')).toHaveLength(2));
    expect(screen.queryByText('讓電腦接手')).toBeNull();
    fireEvent.press(screen.getByText('選單'));
    await see('暗棋');
  });

  it('should say in a few words why it did not work', async () => {
    await openApp();
    fireEvent.press(screen.getByText('加入'));
    fireEvent.press(screen.getByText('加入')); // Nothing typed, nothing tried
    expect(screen.getByText('手機都連同一個 Wi-Fi 或熱點')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('房號'), '1');
    fireEvent.press(screen.getByText('加入'));
    await see('找不到房間');

    noWifiOnce();
    fireEvent.press(screen.getByText('加入'));
    await see('先連上 Wi-Fi 或打開熱點');
    fireEvent.press(screen.getByLabelText('選單'));
    expect(screen.getByText('暗棋')).toBeTruthy();
  });
});
