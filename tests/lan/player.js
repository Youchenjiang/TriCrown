/**
 * One phone without its screen: the real stores and the real connections, in a process of its own.
 * Takes a line of JSON for each thing to do and answers with one whenever something changed.
 *
 * LISTEN_PORT and CONNECT_PORT let two of them run on one computer, SPARE_PORT stands for the ports
 * tried after the usual one; EDIT changes the source of a file, to act as another version of the
 * app. SEED makes every run play the same games. WIFI is the address on the Wi-Fi, CONNECTIONS what
 * the phone lists, and ROOM_AT the only address where somebody answers.
 */

const crypto = require('crypto');
const fs = require('fs');
const net = require('net');
const path = require('path');
const { version: tsVersion } = require('typescript/package.json');

const { LISTEN_PORT, CONNECT_PORT, SPARE_PORT = '1', EDIT, SEED, STORAGE = '{}' } = process.env;
const { WIFI = '127.0.0.1', CONNECTIONS = '', ROOM_AT } = process.env;
const [editFile, from, to] = EDIT ? JSON.parse(EDIT) : [];

if (SEED) {
  let seed = Number(SEED);
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

const compilerOptions = {
  module: 'commonjs',
  target: 'es2020',
  esModuleInterop: true,
  jsx: 'react-jsx',
};
const keptIn = path.join(__dirname, '../../node_modules/.cache/lan-phones');

/**
 * Hundreds of phones start in one run, nearly all from the same source, and translating it took
 * most of their time. So it is kept, under a name made from everything that decides the outcome.
 */
const translate = (source, fileName) => {
  const recipe = JSON.stringify([tsVersion, compilerOptions, path.extname(fileName), source]);
  const kept = path.join(keptIn, `${crypto.createHash('sha256').update(recipe).digest('hex')}.js`);
  try {
    return fs.readFileSync(kept, 'utf8');
  } catch {
    const ts = require('typescript');
    const { outputText } = ts.transpileModule(source, { fileName, compilerOptions });
    // Under its name only once it is whole, because other phones start at the same moment
    fs.mkdirSync(keptIn, { recursive: true });
    fs.writeFileSync(`${kept}.${process.pid}`, outputText);
    fs.renameSync(`${kept}.${process.pid}`, kept);
    return outputText;
  }
};

const compile = (module, filename) => {
  // Computers answer at once
  let source = fs
    .readFileSync(filename, 'utf8')
    .replace('THINKING_LIMIT_MS = 400', 'THINKING_LIMIT_MS = 3');
  if (editFile && filename.endsWith(path.normalize(editFile))) {
    if (!source.includes(from)) throw new Error(`Nothing to edit in ${filename}`);
    source = source.replace(from, to);
  }
  module._compile(translate(source, filename), filename);
};
require.extensions['.ts'] = require.extensions['.tsx'] = compile;
require.extensions['.png'] = require.extensions['.jpg'] = () => {};

const tell = message => process.stdout.write(`${JSON.stringify(message)}\n`);

/** The real ports are for one phone, and here there are many: every other one is `SPARE_PORT` */
const isUsual = port => port === 28617;
const storage = new Map(Object.entries(JSON.parse(STORAGE)));
const stubs = {
  '@react-native-async-storage/async-storage': {
    getItem: async key => storage.get(key) ?? null,
    setItem: async (key, value) => {
      storage.set(key, value);
      if (key.includes('ticket')) tell({ ticket: { [key]: value } });
    },
    removeItem: async key => void storage.delete(key),
  },
  'expo-network': { getIpAddressAsync: async () => WIFI },
  'react-native-tcp-socket': {
    createServer: listener => {
      const server = net.createServer(listener);
      const listen = server.listen.bind(server);
      server.listen = ({ port, ...options }, done) =>
        listen({ ...options, port: Number(isUsual(port) ? LISTEN_PORT : SPARE_PORT) }, done);
      return server;
    },
    createConnection: ({ host, port }, listener) => {
      const isRoom = isUsual(port) && (!ROOM_AT || host === ROOM_AT);
      const target = Number(isRoom ? CONNECT_PORT : SPARE_PORT);
      return net.createConnection({ host: ROOM_AT ? '127.0.0.1' : host, port: target }, listener);
    },
  },
};
/** Boards come along with the games, but nobody looks at them here */
const nothing = new Proxy(function () {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === '__esModule' ? true : nothing),
  apply: () => nothing,
  construct: () => nothing,
});
stubs['react-native'] = new Proxy(nothing, {
  get: (_, key) =>
    key === 'NativeModules'
      ? { TcpSockets: { getAddresses: async () => CONNECTIONS } }
      : nothing[key],
});
const Module = require('module');
const load = Module._load;
Module._load = (name, ...rest) =>
  stubs[name] ?? (/^(react|expo)/.test(name) ? nothing : load(name, ...rest));

const { executeAction } = require('../../src/core/GameEngine.ts');
const { chooseComputerAction } = require('../../src/core/ComputerPlayer.ts');
const { countPiecesLeft, validateAction } = require('../../src/core/PublicView.ts');
const { findGame } = require('../../src/games/index.ts');
const { useBoardGames } = require('../../src/store/boardGames.ts');
const { findComputerToAct, findPersonToAct } = require('../../src/store/play.ts');
const { isComputer, playsHere } = require('../../src/store/seats.ts');
const { useGameStore } = require('../../src/store/gameStore.ts');
const { useScores } = require('../../src/store/scoreStore.ts');
const { isPaused, useOnlineStore } = require('../../src/store/onlineStore.ts');

const game = () => useGameStore.getState();
const online = () => useOnlineStore.getState();
const boardGames = () => useBoardGames.getState();

const listActions = match => {
  const cells = match.board.map((_, index) => index);
  return cells
    .flatMap(fromIndex => [
      { type: 'flip', pieceIndex: fromIndex },
      ...cells.flatMap(toIndex => [
        { type: 'move', fromIndex, toIndex },
        { type: 'capture', fromIndex, toIndex },
      ]),
    ])
    .filter(action => validateAction(match, action).isValid);
};

const play = action => {
  if (action.type === 'flip') game().flipPiece(action.pieceIndex);
  else if (action.type === 'move') game().movePiece(action.fromIndex, action.toIndex);
  else game().capturePiece(action.fromIndex, action.toIndex);
};

/**
 * At random, except that captures come first. Classic games have no limit and two players can
 * chase each other for ever, so later on whoever has more pieces plays to win, and the other one
 * walks into it.
 */
const choose = match => {
  const actions = listActions(match);
  const pick = type => actions.filter(action => action.type === type);
  let choices = actions;
  if ((match.turnCount ?? 0) < 80) {
    if (pick('capture').length > 0) choices = pick('capture');
  } else if (pick('flip').length > 0) {
    choices = pick('flip');
  } else {
    const own = match.playerFactionMap[match.currentPlayerIndex];
    const left = match.factions.map(({ id }) => countPiecesLeft(match, id));
    const isAhead = countPiecesLeft(match, own) === Math.max(...left);
    if (isAhead) return chooseComputerAction(match, 'normal');
    const isGivingAway = action =>
      listActions(executeAction(match, action)).some(({ type }) => type === 'capture');
    const gifts = actions.filter(isGivingAway);
    if (gifts.length > 0) choices = gifts;
  }
  return choices[Math.floor(Math.random() * choices.length)];
};

/** Plays by itself as long as it may, for everybody on this phone, the computers included */
let isEager = false;
let isDue = false;
const playOn = () => {
  if (isDue) return;
  isDue = true;
  setImmediate(() => {
    isDue = false;
    if (!isEager || isPaused(online())) return;
    if (boardGames().apart) playBoardGame();
    else if (game().isApart) playDarkChess();
  });
};
const playDarkChess = () => {
  const { match, seats, isAsking, askHost, playComputerTurn } = game();
  if (match.status === 'ended' || isAsking) return;
  const seat = seats[match.currentPlayerIndex];
  if (playsHere(seat)) play(choose(match));
  else if (isComputer(seat) && !askHost) playComputerTurn();
};
const playBoardGame = () => {
  const { apart, act, playComputerTurn } = boardGames();
  const { gameId, state } = apart.play;
  const { engine } = findGame(gameId);
  if (apart.isAsking || engine.result(state)) return;
  const person = findPersonToAct(findGame(gameId), apart.play);
  if (person !== null) {
    const actions = engine.legalActions(engine.viewFor(state, person), person);
    act(gameId, person, actions[Math.floor(Math.random() * actions.length)]);
  } else if (!apart.askHost && findComputerToAct(findGame(gameId), apart.play) !== null) {
    playComputerTurn(gameId);
  }
};

let isShowDue = false;
const show = () => {
  if (isShowDue) return;
  isShowDue = true;
  setImmediate(showNow);
};
const showNow = () => {
  isShowDue = false;
  const { match, history, seats, isAsking, isApart, pastGames, error } = game();
  const { apart, pastPlays } = boardGames();
  const { open, join, again, letComputerPlay, leave, ...room } = online();
  tell({
    online: room,
    game: { match, seats, isAsking, isApart, error, positions: history.length },
    play: apart && {
      gameId: apart.play.gameId,
      seats: apart.play.seats,
      state: apart.play.state,
      turn: apart.play.steps.length,
      isAsking: apart.isAsking,
      isEnded: findGame(apart.play.gameId).engine.result(apart.play.state) !== null,
    },
    pastGames: pastGames.length + pastPlays.length,
    score: useScores.getState().room,
    ownScore: useScores.getState().own,
  });
  playOn();
};
useGameStore.subscribe(show);
useBoardGames.subscribe(show);
useOnlineStore.subscribe(show);
useScores.subscribe(show);

const orders = {
  open: ({ gameId, table, variant }) => {
    if (variant) boardGames().setVariant(gameId, variant);
    online().open(gameId, table);
  },
  join: ({ typed }) => online().join(typed),
  play: ({ action }) => play(action),
  playOn: ({ isOn }) => {
    isEager = isOn;
    playOn();
  },
  again: () => online().again(),
  computer: () => online().letComputerPlay(),
  leave: () => online().leave(),
  history: () => tell({ history: boardGames().apart?.play ?? [...game().history, game().match] }),
  stop: () => process.exit(0),
};
require('readline')
  .createInterface({ input: process.stdin })
  .on('line', line => {
    const order = JSON.parse(line);
    orders[order.do](order);
  });
tell({ isReady: true });
