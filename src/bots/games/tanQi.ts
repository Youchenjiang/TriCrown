/**
 * 彈棋, for three and for two, for players from outside the app
 * Pure TypeScript - NO React dependencies
 *
 * There are no cells here, and a piece can be shot any way there is. The list holds shots that
 * are aimed at somebody, and any other one may be answered too.
 */

import { t } from '../../i18n';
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
  groundOf,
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
import { OpenGame, nameColor } from '../openGame';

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
  const { spots } = simulate(state.spots, state.kinds, { piece, dx, dy }, groundOf(state));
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

const words = () => t.programs.tanQi;
const nameOf = ({ kinds }: State, piece: number) => `${t.tanQi.units[kinds[piece]].word}(${piece})`;

function describeShot(state: State, { piece, dx, dy }: Shot, at?: number) {
  const spots = outcomeOf(state, { piece, dx, dy });
  const player = ownerOf(piece);
  const gone = state.spots.flatMap((spot, i) => (spot && !spots[i] ? [i] : []));
  const falls = gone.filter(i => ownerOf(i) === player).length;
  const knocks = gone.length - falls;
  const way =
    at === undefined ? words().towards(dx, dy) : words().aimedAt(ownerOf(at), nameOf(state, at));
  const strength = Math.round((lengthOf([dx, dy]) / FULL_PULL) * 100);
  return {
    text: words().shoots(nameOf(state, piece), way, strength, knocks, falls),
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
  get name() {
    return t.games.tanQi;
  },
  playerCounts: [3, 2],
  stateVersion: 2,
  roomVersions: [3],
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
      return { text: words().setup(layout), layout };
    }
    const at = findTarget(view, action);
    return { ...describeShot(view, action, at), ...(at !== undefined && { at }) };
  },

  describeEvent(before, after, _player, action) {
    if (isLiningUp(action)) return { text: words().ready };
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
    if (isPreparing(view)) return words().preparing;
    const colors = sidesOf(playerCountOf(view));
    const lines = colors.map((color, side) => {
      const pieces = view.spots.flatMap((spot, piece) =>
        spot && ownerOf(piece) === side
          ? [words().where(nameOf(view, piece), ...spot, Math.round(lengthOf(spot)))]
          : []
      );
      const whose = side === player ? t.programs.you : t.programs.player(side);
      const list = pieces.length > 0 ? pieces : [words().allGone];
      return [words().side(whose, nameColor(color)), ...list.map(line => `  ${line}`)].join('\n');
    });
    return [words().arena(view.radius, isFenced(view)), ...lines].join('\n');
  },

  get fields() {
    return words().fields(LEAST_PULL, FULL_PULL);
  },

  rules: players =>
    words().rules(players, {
      pieces: SIZE,
      fenced: FENCED_SHOTS,
      smallerFrom: FIRST_SMALLER_ROUND,
      rounds: LAST_ROUND,
    }),
};
