/**
 * Who will win from here? Nobody wrote that down: the computer played more than 20,000 games
 * against itself, and a small net learned it from how they ended. mind.json holds what it learned.
 *
 * It sees who could throw out whom, how near the edge everybody is, and whose turn it is.
 */

import { FENCED_SHOTS, State, engine, playerCountOf, radiusIn } from './engine';
import weights from './mind.json';
import { BLAST_RADIUS, BLAST_SPEED, BOUNCE, FLIGHT_LENGTH, FRICTION } from './physics';
import { CATAPULT, SIZE, UNITS, ownerOf } from './units';

/** What it is told of a piece: its kind, where it is, who threatens it and whom it does */
const PIECE = 15;
const [FROM_MIDDLE, CUBED, AFTER_THIS_ROUND, IS_GOING, IN_DANGER, THREATENS] = [5, 6, 7, 8, 9, 13];
/** Neurons that look at one piece; their sums over a side go on to the others */
const FIRST = weights.pieceBias.length;
const SIDES = 3;
/** After the sums of the three sides: what is known of the whole */
const WHOLE = SIDES * FIRST;
const [WHOSE_TURN, HOW_MANY] = [WHOLE + 5, WHOLE + 8];

const MOST = 1.3;
const LEAST_ROOM = 20;
/** Beside the middle of a rival, as parts of the way between two that touch */
const CUTS = [0, -0.4, 0.4].map(side => ({ side, full: Math.sqrt(1 - side * side) }));
/** A stone comes down so far on the inner side, and flies at least so far */
const DROP = 130;
const SHORTEST_FLIGHT = 110;

const slideOf = (square: number) => square / FRICTION / 2;
const SQUARES = UNITS.map(({ speed }) => speed * speed);
const PUSHED = UNITS.map(({ radius, mass }) => {
  const near = 1 - Math.max(0, DROP - radius) / BLAST_RADIUS;
  return slideOf(((BLAST_SPEED * (0.35 + 0.65 * near)) / mass) ** 2);
});
const SHARES = UNITS.map(({ mass }) =>
  UNITS.map(other => ((1 + BOUNCE) * mass) / (mass + other.mass))
);

/** How well one can throw another out from where it stands: 1 is just over the edge */
function threatOf({ spots, kinds, radius }: State, piece: number, other: number): number {
  const [x, y] = spots[piece]!;
  const [toX, toY] = spots[other]!;
  const [kind, target] = [kinds[piece], kinds[other]];
  const wayX = toX - x;
  const wayY = toY - y;
  const away = Math.sqrt(wayX * wayX + wayY * wayY) || 1;
  const square = toX * toX + toY * toY;
  if (kind === CATAPULT) {
    if (away < SHORTEST_FLIGHT || away > FLIGHT_LENGTH) return 0;
    return Math.min(MOST, PUSHED[target] / Math.max(LEAST_ROOM, radius - Math.sqrt(square)));
  }
  const reach = UNITS[kind].radius + UNITS[target].radius;
  let best = 0;
  for (const { side, full } of CUTS) {
    const beside = side * reach;
    if (Math.abs(beside) >= away) continue;
    const ahead = Math.sqrt(away * away - beside * beside);
    const dx = (wayX * ahead - wayY * beside) / away / away;
    const dy = (wayY * ahead + wayX * beside) / away / away;
    const way = Math.max(0, ahead - reach * full);
    const left = SQUARES[kind] - 2 * FRICTION * way;
    if (left <= 0) continue;
    const pushX = (wayX - dx * way) / reach;
    const pushY = (wayY - dy * way) / reach;
    const along = toX * pushX + toY * pushY;
    const room = Math.sqrt(Math.max(0, along * along + radius * radius - square)) - along;
    const part = full * SHARES[kind][target];
    best = Math.max(best, slideOf(left * part * part) / Math.max(LEAST_ROOM, room));
  }
  return Math.min(MOST, best);
}

/** Everything about every piece, PIECE numbers for each */
function lookAt(state: State): number[] {
  const { spots, kinds, radius } = state;
  const players = playerCountOf(state);
  const next = radiusIn(state.round + 1);
  const seen: number[] = new Array(spots.length * PIECE).fill(0);
  const there = spots.flatMap((spot, piece) => (spot ? [piece] : []));
  for (const piece of there) {
    const [x, y] = spots[piece]!;
    const at = piece * PIECE;
    const away = Math.sqrt(x * x + y * y);
    seen[at + kinds[piece]] = 1;
    seen[at + FROM_MIDDLE] = away / radius;
    seen[at + CUBED] = (away / radius) ** 3;
    seen[at + AFTER_THIS_ROUND] = Math.min(MOST, away / next);
    seen[at + IS_GOING] = away > next ? 1 : 0;
  }
  // The strongest threat, and how many are enough; those of the next player apart from the others
  const note = (at: number, threat: number) => {
    if (threat > seen[at]) seen[at] = threat;
    if (threat >= 1) seen[at + 1] += 0.34;
  };
  for (const piece of there) {
    for (const other of there) {
      const [own, rival] = [ownerOf(piece), ownerOf(other)];
      if (own === rival) continue;
      const threat = threatOf(state, piece, other);
      if (threat <= 0) continue;
      const isNext = (own - rival + players) % players === 1;
      note(other * PIECE + IN_DANGER + (isNext ? 0 : 2), threat);
      note(piece * PIECE + THREATENS, threat);
    }
  }
  return seen;
}

/** Adds a layer of the net to what is in `out`; whatever is 0 or less was not awake */
function feed(from: number[], layer: number[], out: number[]) {
  const width = out.length;
  for (let i = 0; i < from.length; i++) {
    const value = from[i];
    if (value <= 0) continue;
    for (let j = 0; j < width; j++) out[j] += value * layer[i * width + j];
  }
}

/** For a draw: better than losing, much worse than winning */
const DRAWN = 0.3;

/** How likely every player is to win, from 0 to 1 */
export function foresee(state: State): number[] {
  const players = playerCountOf(state);
  const all = Array.from({ length: players }, (_, player) => player);
  const result = engine.result(state);
  if (result) {
    const { winner } = result;
    return all.map(player => (winner === null ? DRAWN : winner === player ? 1 : 0));
  }
  const seen = lookAt(state);
  const counts = all.map(() => 0);
  const sums = all.map(() => new Array<number>(FIRST).fill(0));
  state.spots.forEach((spot, piece) => {
    if (!spot) return;
    counts[ownerOf(piece)] += 1 / SIZE;
    const awake = [...weights.pieceBias];
    feed(seen.slice(piece * PIECE, (piece + 1) * PIECE), weights.piece, awake);
    const sum = sums[ownerOf(piece)];
    for (let i = 0; i < FIRST; i++) if (awake[i] > 0) sum[i] += awake[i];
  });

  return all.map(player => {
    if (counts[player] === 0) return 0;
    const whole = new Array<number>(HOW_MANY + SIDES).fill(0);
    all.forEach(place => {
      const side = (player + place) % players;
      sums[side].forEach((value, i) => (whole[place * FIRST + i] = value));
      whole[HOW_MANY + place] = counts[side];
    });
    whole[WHOLE] = state.radius / 1000;
    whole[WHOLE + 1] = radiusIn(state.round + 1) / 1000;
    whole[WHOLE + 2] = state.round / 25;
    whole[WHOLE + 3] = Math.max(0, FENCED_SHOTS - state.count) / 3;
    whole[WHOLE + 4] = players === 3 ? 1 : 0;
    whole[WHOSE_TURN + ((state.turn - player + players) % players)] = 1;
    const second = [...weights.wholeBias];
    feed(whole, weights.whole, second);
    const third = [...weights.deepBias];
    feed(second, weights.deep, third);
    const last = [...weights.lastBias];
    feed(third, weights.last, last);
    return 1 / (1 + Math.exp(-last[0]));
  });
}
