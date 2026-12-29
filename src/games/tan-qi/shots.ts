/**
 * Shots worth a thought, and about what they lead to. A knock is simple enough to tell without
 * trying it out, as long as nobody else stands in the way.
 */

import { State, isAllowed } from './engine';
import {
  BLAST_RADIUS,
  BLAST_SPEED,
  BOUNCE,
  FLIGHT_LENGTH,
  FRICTION,
  FULL_PULL,
  Shot,
  Spot,
} from './physics';
import { CATAPULT, FORMER_SOLDIER, SOLDIER, UNITS, ownerOf } from './units';

/** A shot in whole numbers, as strong as allowed at most */
export function toShot(piece: number, dx: number, dy: number): Shot {
  const length = Math.sqrt(dx * dx + dy * dy);
  const part = Math.min(1, (FULL_PULL - 1) / length);
  return { piece, dx: Math.round(dx * part) + 0, dy: Math.round(dy * part) + 0 };
}

/** Around 0, mostly within -1 to 1 */
const shake = (random: () => number) => (random() + random() + random() - 1.5) * 1.4;

/** As a hand does it that is not quite steady; `amount` is how far off it usually is, as a part */
export function shaken({ piece, dx, dy }: Shot, amount: number, random: () => number): Shot {
  const turn = shake(random) * amount;
  const strength = 1 + shake(random) * amount;
  return toShot(piece, (dx - dy * turn) * strength, (dy + dx * turn) * strength);
}

/** Which shots to think of */
export interface Aims {
  /** How far beside the middle of a rival, as parts of the way between the two when they touch */
  sides: readonly number[];
  /** Parts of a full pull */
  pulls: readonly number[];
  /** Where a stone comes down, in units on the inner side of a rival: it pushes outwards */
  drops: readonly number[];
}

export interface Idea {
  shot: Shot;
  /** 1 and more when it should just push somebody off, less the further that is away */
  hope: number;
}

/** Much further than over the edge is no better */
const MOST_HOPE = 1.3;
/** Nobody is so near the edge that nothing is left to it */
const LEAST_ROOM = 20;
/** A softer shot is a little less sure */
const SOFTER = 0.05;
/** Nearer to the middle than this there is no need to go back to it */
const SAFE_DISTANCE = 250;
const WAYS_BACK = [0.4, 0.75, 1];

const lengthOf = (x: number, y: number) => Math.sqrt(x * x + y * y);
/** How far something slides that is this fast */
const slideOf = (speed: number) => (speed * speed) / FRICTION / 2;
const radiusOf = ({ kinds, soldier = FORMER_SOLDIER }: State, piece: number) =>
  kinds[piece] === SOLDIER ? soldier : UNITS[kinds[piece]].radius;

/** How well a push sends a piece off the sand, along a way of length 1 */
function hopeOf([x, y]: Spot, [wayX, wayY]: Spot, speed: number, radius: number): number {
  const along = x * wayX + y * wayY;
  const room = Math.sqrt(Math.max(0, along * along + radius * radius - x * x - y * y)) - along;
  return Math.min(MOST_HOPE, slideOf(speed) / Math.max(LEAST_ROOM, room));
}

function throwAt(state: State, piece: number, other: number, { drops }: Aims): Idea[] {
  const [x, y] = state.spots[piece]!;
  const target = state.spots[other]!;
  const middle = lengthOf(...target) || 1;
  const outwards: Spot = [target[0] / middle, target[1] / middle];
  return drops.map(inner => {
    const near = 1 - Math.max(0, inner - radiusOf(state, other)) / BLAST_RADIUS;
    const speed = (BLAST_SPEED * (0.35 + 0.65 * near)) / UNITS[state.kinds[other]].mass;
    const part = FULL_PULL / FLIGHT_LENGTH;
    return {
      shot: toShot(
        piece,
        (target[0] - outwards[0] * inner - x) * part,
        (target[1] - outwards[1] * inner - y) * part
      ),
      hope: hopeOf(target, outwards, speed, state.radius),
    };
  });
}

function knockAt(state: State, piece: number, other: number, { sides, pulls }: Aims): Idea[] {
  const [x, y] = state.spots[piece]!;
  const target = state.spots[other]!;
  const [wayX, wayY] = [target[0] - x, target[1] - y];
  const away = lengthOf(wayX, wayY);
  const reach = radiusOf(state, piece) + radiusOf(state, other);
  const { mass, speed } = UNITS[state.kinds[piece]];
  const share = mass / (mass + UNITS[state.kinds[other]].mass);
  return sides.flatMap(side => {
    const beside = side * reach;
    if (Math.abs(beside) >= away) return [];
    // Straight on until the two touch; then the other goes along the line between them
    const ahead = Math.sqrt(away * away - beside * beside);
    const dx = (wayX * ahead - wayY * beside) / away / away;
    const dy = (wayY * ahead + wayX * beside) / away / away;
    const full = Math.sqrt(1 - side * side);
    const way = Math.max(0, ahead - reach * full);
    const push: Spot = [(wayX - dx * way) / reach, (wayY - dy * way) / reach];
    return pulls.flatMap(pull => {
      const square = (speed * pull) ** 2 - 2 * FRICTION * way;
      if (square <= 0) return [];
      const pushed = (1 + BOUNCE) * Math.sqrt(square) * full * share;
      return {
        shot: toShot(piece, dx * pull * FULL_PULL, dy * pull * FULL_PULL),
        hope: hopeOf(target, push, pushed, state.radius) - (1 - pull) * SOFTER,
      };
    });
  });
}

/** The part of a full pull that sends a piece so far */
const pullFor = (kind: number, way: number) =>
  kind === CATAPULT ? way / FLIGHT_LENGTH : Math.sqrt(way * 2 * FRICTION) / UNITS[kind].speed;

/** Back towards the middle, some of the way or all of it */
function goBack({ spots, kinds, radius }: State, piece: number): Idea[] {
  const [x, y] = spots[piece]!;
  const away = lengthOf(x, y);
  if (away < SAFE_DISTANCE) return [];
  const kind = kinds[piece];
  return WAYS_BACK.map(part => {
    const way = away * part;
    const strength = (-Math.min(1, pullFor(kind, way)) * FULL_PULL) / away;
    return { shot: toShot(piece, x * strength, y * strength), hope: 0.6 + (0.4 * away) / radius };
  });
}

/** The most promising shots of a player, best first */
export function findIdeas(
  state: State,
  player: number,
  aims: Aims,
  most: number,
  withRetreats = false
): Shot[] {
  const pieces = state.spots.flatMap((spot, piece) => (spot ? [piece] : []));
  const rivals = pieces.filter(piece => ownerOf(piece) !== player);
  return pieces
    .filter(piece => ownerOf(piece) === player)
    .flatMap(piece => {
      const attack = state.kinds[piece] === CATAPULT ? throwAt : knockAt;
      const attacks = rivals.flatMap(other => attack(state, piece, other, aims));
      return withRetreats ? [...attacks, ...goBack(state, piece)] : attacks;
    })
    .filter(({ shot }) => isAllowed(state, player, shot))
    .sort((a, b) => b.hope - a.hope)
    .slice(0, most)
    .map(({ shot }) => shot);
}

/** Eight ways, as parts of the arena */
const WAYS: readonly Spot[] = [
  [1, 0],
  [0.7, 0.7],
  [0, 1],
  [-0.7, 0.7],
  [-1, 0],
  [-0.7, -0.7],
  [0, -1],
  [0.7, -0.7],
];
/** To the middle and to places around it, wherever that is, for whoever gets out of the way */
export function findWays(state: State, player: number): Shot[] {
  const places: Spot[] = [
    [0, 0],
    ...[0.3, 0.6].flatMap(part =>
      WAYS.map(([x, y]): Spot => [x * part * state.radius, y * part * state.radius])
    ),
  ];
  return state.spots
    .flatMap((spot, piece) => {
      if (!spot || ownerOf(piece) !== player) return [];
      const kind = state.kinds[piece];
      return places.map(([toX, toY]) => {
        const [x, y] = [toX - spot[0], toY - spot[1]];
        const way = lengthOf(x, y) || 1;
        const strength = (Math.min(1, pullFor(kind, way)) * FULL_PULL) / way;
        return toShot(piece, x * strength, y * strength);
      });
    })
    .filter(shot => isAllowed(state, player, shot));
}
