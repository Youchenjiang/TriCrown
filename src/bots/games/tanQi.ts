/**
 * 彈棋, for three and for two, for players from outside the app
 * Pure TypeScript - NO React dependencies
 *
 * There are no cells here, and a piece can be shot any way there is. The list holds shots that
 * are aimed at somebody, and any other one may be answered too.
 */

import { chooseAction } from '../../games/tan-qi/computer';
import {
  Action,
  FENCED_SHOTS,
  FIRST_SMALLER_ROUND,
  LAST_ROUND,
  LEAST_PULL,
  State,
  countPieces,
  engine,
  isAllowed,
  isFenced,
  isLiningUp,
  isPreparing,
  playerCountOf,
} from '../../games/tan-qi/engine';
import {
  FLIGHT_LENGTH,
  FRICTION,
  FULL_PULL,
  Shot,
  Spot,
  simulate,
} from '../../games/tan-qi/physics';
import { CIRCLES, Team, turnToSeat } from '../../games/tan-qi/places';
import { sidesOf } from '../../games/tan-qi/sides';
import { CATAPULT, SIZE, UNITS, ownerOf } from '../../games/tan-qi/units';
import type { OpenMap } from '../format';
import { COLOR_NAMES, OpenGame } from '../openGame';

const KINDS = ['General', 'Rider', 'Elephant', 'Catapult', 'Soldier'];
const LETTERS = KINDS.map(kind => kind[0]);
/** Parts of a full pull */
const STRENGTHS = [1, 0.6];
/** A stone comes down this far on the inner side, so that everybody is pushed outwards */
const LANDS_BEFORE = 120;
/** Nearer to the middle than this there is no need to go back to it */
const SAFE_DISTANCE = 350;

/** 1E 3S 4R 5C 9G: a circle and what stands there, five times */
const writeTeam = (team: Team) =>
  team.map(([circle, kind]) => `${circle}${LETTERS[kind]}`).join(' ');
const readTeam = (layout: string): Team =>
  layout
    .trim()
    .split(/\s+/)
    .map(place => [parseInt(place, 10), LETTERS.indexOf(place.slice(-1))]);

function createMap(players: number): OpenMap {
  return {
    cells: [],
    sides: Array.from({ length: players }, (_, side) => ({
      circles: turnToSeat(CIRCLES, side, players),
    })),
    units: UNITS.map(({ radius, mass, speed }, kind) => ({
      kind: KINDS[kind],
      radius,
      mass,
      // A stone goes through the air instead
      ...(kind === CATAPULT ? { flight: FLIGHT_LENGTH } : { speed }),
    })),
  };
}
const MAPS = [2, 3].map(createMap);

const lengthOf = ([x, y]: Spot) => Math.sqrt(x * x + y * y);

/** What a shot does. Asked for several times in a row, for a move, its outcome and its story. */
const outcomes = new WeakMap<State['spots'], Map<string, State['spots']>>();
function outcomeOf(state: State, { piece, dx, dy }: Shot): State['spots'] {
  const known = outcomes.get(state.spots) ?? new Map<string, State['spots']>();
  outcomes.set(state.spots, known);
  const key = `${piece} ${dx} ${dy}`;
  const found = known.get(key);
  if (found) return found;
  const ground = { radius: state.radius, isFenced: isFenced(state) };
  const { spots } = simulate(state.spots, state.kinds, { piece, dx, dy }, ground);
  known.set(key, spots);
  return spots;
}

/** At every rival, and back to the middle for whoever is far out */
function aimShots(state: State, player: number): Shot[] {
  const shots: Shot[] = [];
  state.spots.forEach((spot, piece) => {
    if (!spot || ownerOf(piece) !== player) return;
    const isFlying = state.kinds[piece] === CATAPULT;
    const aim = ([x, y]: Spot, strength: number) => {
      const way: Spot = [x - spot[0], y - spot[1]];
      const part = Math.min(FULL_PULL - 1, strength) / (lengthOf(way) || 1);
      // Whole numbers, and never -0, which would not survive its way to a phone
      const shot = { piece, dx: Math.round(way[0] * part) + 0, dy: Math.round(way[1] * part) + 0 };
      if (isAllowed(state, player, shot)) shots.push(shot);
    };
    state.spots.forEach((target, other) => {
      if (!target || ownerOf(other) === player) return;
      if (!isFlying) {
        STRENGTHS.forEach(part => aim(target, FULL_PULL * part));
        return;
      }
      const part = 1 - LANDS_BEFORE / Math.max(LANDS_BEFORE, lengthOf(target));
      const landing: Spot = [target[0] * part, target[1] * part];
      const way = lengthOf([landing[0] - spot[0], landing[1] - spot[1]]);
      aim(landing, (way / FLIGHT_LENGTH) * FULL_PULL);
    });
    const away = lengthOf(spot) * 0.7;
    if (away < SAFE_DISTANCE * 0.7) return;
    const { speed } = UNITS[state.kinds[piece]];
    const part = isFlying ? away / FLIGHT_LENGTH : Math.sqrt(away * 2 * FRICTION) / speed;
    aim([0, 0], FULL_PULL * part);
  });
  return shots;
}

const nameOf = ({ kinds }: State, piece: number) => `${UNITS[kinds[piece]].word}(${piece})`;

function describeShot(state: State, { piece, dx, dy }: Shot, at?: number) {
  const spots = outcomeOf(state, { piece, dx, dy });
  const player = ownerOf(piece);
  const gone = state.spots.flatMap((spot, i) => (spot && !spots[i] ? [i] : []));
  const falls = gone.filter(i => ownerOf(i) === player).length;
  const knocks = gone.length - falls;
  const way =
    at === undefined ? `往 (${dx}, ${dy})` : `彈向 ${ownerOf(at)} 號的${nameOf(state, at)}`;
  const strength = Math.round((lengthOf([dx, dy]) / FULL_PULL) * 100);
  const outcome = [
    ...(knocks > 0 ? [`撞出 ${knocks} 顆`] : []),
    ...(falls > 0 ? [`自己掉 ${falls} 顆`] : []),
  ];
  return {
    text: [`${nameOf(state, piece)} ${way}`, `力道 ${strength}%`, ...outcome].join('，'),
    piece,
    dx,
    dy,
    knocks,
    falls,
  };
}

/** The rival nearest to where a shot points, if any is about there */
function findTarget({ spots, kinds }: State, { piece, dx, dy }: Shot): number | undefined {
  const [x, y] = spots[piece]!;
  const length = lengthOf([dx, dy]);
  let best: { other: number; ahead: number } | undefined;
  spots.forEach((spot, other) => {
    if (!spot || ownerOf(other) === ownerOf(piece)) return;
    const [ox, oy] = [spot[0] - x, spot[1] - y];
    const ahead = (ox * dx + oy * dy) / length;
    const aside = Math.abs(ox * dy - oy * dx) / length;
    const reach = UNITS[kinds[piece]].radius + UNITS[kinds[other]].radius;
    if (ahead > 0 && aside < reach / 2 && (!best || ahead < best.ahead)) best = { other, ahead };
  });
  return best?.other;
}

export const tanQi: OpenGame<State, Action> = {
  id: 'tan-qi',
  name: '彈棋',
  playerCounts: [3, 2],
  stateVersion: 2,
  canLookAhead: true,
  mostSteps: 300,
  start: engine.start,
  playersToAct: engine.playersToAct,
  legalActions: (state, player) => {
    if (isPreparing(state)) return engine.legalActions(state, player);
    if (engine.result(state) || player !== state.turn) return [];
    const shots = aimShots(state, player);
    return shots.length > 0 ? shots : engine.legalActions(state, player);
  },
  apply: engine.apply,
  result: engine.result,
  viewFor: engine.viewFor,
  chooseAction,

  map: players => MAPS[players - 2],

  read(view) {
    const colors = sidesOf(playerCountOf(view));
    const isHidden = isPreparing(view);
    return {
      cells: [],
      countdown: Math.max(0, LAST_ROUND + 1 - view.round),
      // Nobody is told what the others bring before everybody is ready
      pieces: view.spots.map((spot, piece) =>
        spot && !isHidden
          ? {
              owner: ownerOf(piece),
              color: colors[ownerOf(piece)],
              kind: KINDS[view.kinds[piece]],
              x: spot[0],
              y: spot[1],
            }
          : null
      ),
      arena: { radius: view.radius, isFenced: isFenced(view) },
      sides: colors.map((color, player) => {
        const pieces = countPieces(view, player);
        return { color, isOut: pieces === 0, score: pieces, pieces };
      }),
    };
  },

  describeMove(view, _player, action) {
    if (isLiningUp(action)) {
      const layout = writeTeam(action.team);
      return { text: `排成 ${layout}`, layout };
    }
    const at = findTarget(view, action);
    return { ...describeShot(view, action, at), ...(at !== undefined && { at }) };
  },

  describeEvent(before, after, _player, action) {
    if (isLiningUp(action)) return { text: '排好了' };
    const out = Array.from({ length: playerCountOf(before) }, (_, side) => side).filter(
      side => countPieces(before, side) > 0 && countPieces(after, side) === 0
    );
    return { ...describeShot(before, action), ...(out.length > 0 && { out }) };
  },

  readAnswer({ layout, piece, dx, dy }) {
    if (typeof layout === 'string') return { team: readTeam(layout) };
    return piece === undefined ? null : ({ piece, dx, dy } as Shot);
  },
  isAllowed,

  draw(view, player) {
    if (isPreparing(view)) return '還在排兵，看不到別人帶什麼';
    const colors = sidesOf(playerCountOf(view));
    const lines = colors.map((color, side) => {
      const pieces = view.spots.flatMap((spot, piece) =>
        spot && ownerOf(piece) === side
          ? [
              `${nameOf(view, piece)} 在 (${spot[0]}, ${spot[1]})，離中心 ${Math.round(lengthOf(spot))}`,
            ]
          : []
      );
      const whose = side === player ? '你' : `玩家 ${side}`;
      const list = pieces.length > 0 ? pieces : ['全部掉下去了'];
      return [`${whose}（${COLOR_NAMES[color]}）`, ...list.map(line => `  ${line}`)].join('\n');
    });
    const edge = isFenced(view) ? '，現在有圍欄，不會掉下去' : '';
    return [`圓場半徑 ${view.radius}${edge}。括號前的數字是棋子編號`, ...lines].join('\n');
  },

  fields: [
    '這種棋沒有格子，cells 是空的，棋子的位置在 pieces。pieces[i] 是第 i 顆棋 { owner, color, kind, x, y }，掉下去就是 null。0 到 4 是 0 號玩家的，5 到 9 是 1 號的，依此類推。',
    '圓場的中心是 (0, 0)，y 往下是正的。arena.radius 是現在的半徑，離中心比它遠就掉下去。arena.isFenced 是 true 時有圍欄，這一彈不會掉。',
    'kind 是 General 將、Rider 騎、Elephant 象、Catapult 車、Soldier 卒。map.units 有每一種的 radius（大小）、mass（重量）、speed（全力時的速度）；車是 flight（全力時飛多遠）。',
    `走法是 piece（彈哪一顆）、dx、dy（往哪個方向飛，越長越用力）。dx、dy 要整數，長度 ${LEAST_PULL} 到 ${FULL_PULL}。`,
    'moves 只列出瞄準別人的幾種彈法，at 是瞄準哪一顆，knocks 和 falls 是會撞出別人幾顆、自己掉幾顆。',
    '也可以自己算方向，直接回傳 { piece, dx, dy }，用 turn.after 試得到結果。',
    'sides[i].score 和 pieces 都是還剩幾顆。countdown 是還剩幾輪。',
  ],

  rules: players => [
    `每人 ${SIZE} 顆棋，輪流彈一顆，把別人的棋撞出圓場。只剩自己的棋在場上就贏。`,
    '將：撞出別人，而且自己還在場上，就能再彈一次。騎：最快。象：又大又重，推不太動。卒：個子小。',
    '車不滑，是飛過去，落地時把附近的棋都往外推，自己人也會被推。',
    `前 ${FENCED_SHOTS} 彈有圍欄，誰都不會掉下去。`,
    `第 ${FIRST_SMALLER_ROUND} 輪開始圓場每輪變小。${LAST_ROUND} 輪下完，剩最多棋的贏，一樣多和棋。`,
    '自己的棋全部掉下去就出局。',
    '開局先排兵：從 moves 選一種，或回答 {"layout":"1E 3S 4R 5C 9G"} 自己排：五組「圓圈編號 0 到 11」加「兵種第一個字母」，同一種最多兩顆。',
    `map.sides[你].circles 是 12 個圓圈的位置。${players === 3 ? '三個人' : '兩個人'}都排好才看得到別人帶什麼。`,
  ],
};
