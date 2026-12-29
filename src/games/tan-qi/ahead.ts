/**
 * How the hard computer thinks: it knows without trying about how far a knock sends somebody, tries
 * the most promising shots out, and then thinks about what the others would answer to the best.
 */

import type { Style } from '../types';
import { State, engine, groundOf, isAllowed, playerCountOf, radiusIn } from './engine';
import { judge } from './judge';
import {
  BLAST_RADIUS,
  BLAST_SPEED,
  BOUNCE,
  FLIGHT_LENGTH,
  FRICTION,
  FULL_PULL,
  Shot,
  Spot,
  simulate,
} from './physics';
import { CATAPULT, FORMER_SOLDIER, SOLDIER, UNITS, ownerOf } from './units';

const T = (globalThis as any).TUNE ?? {};
const TRIES = T.tries ?? 90, KEEP = T.keep ?? 8, ROUNDS = T.rounds ?? 4, REPLIES = T.replies ?? 6, SURE = T.sure ?? 0.7, HAND = T.hand ?? 0.014;

interface Idea { shot: Shot; hope: number }

const shake = (random: () => number) => (random() + random() + random() - 1.5) * 1.4;
export function toShot(piece: number, dx: number, dy: number): Shot {
  const length = Math.sqrt(dx * dx + dy * dy);
  const part = Math.min(1, (FULL_PULL - 1) / length);
  return { piece, dx: Math.round(dx * part) + 0, dy: Math.round(dy * part) + 0 };
}
export function shaken({ piece, dx, dy }: Shot, amount: number, random: () => number): Shot {
  const turn = shake(random) * amount;
  const strength = 1 + shake(random) * amount;
  return toShot(piece, (dx - dy * turn) * strength, (dy + dx * turn) * strength);
}

const radiusOf = (state: State, piece: number) =>
  state.kinds[piece] === SOLDIER ? state.soldier ?? FORMER_SOLDIER : UNITS[state.kinds[piece]].radius;

/** From a spot that way, how far it is to the edge */
function toEdge(x: number, y: number, nx: number, ny: number, radius: number): number {
  const along = x * nx + y * ny;
  return Math.sqrt(Math.max(0, along * along + radius * radius - x * x - y * y)) - along;
}

const SIDES = T.sides ?? [0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8];
const PULLS = T.pulls ?? [1, 0.75, 0.5];
const DROPS = [60, 130, 210];

function findIdeas(state: State, player: number, sides: number[], pulls: number[], drops: number[]): Idea[] {
  const ideas: Idea[] = [];
  const { spots, kinds, radius } = state;
  for (let piece = 0; piece < spots.length; piece++) {
    const spot = spots[piece];
    if (!spot || ownerOf(piece) !== player) continue;
    const [x, y] = spot;
    const kind = kinds[piece];
    const { mass, speed } = UNITS[kind];
    for (let other = 0; other < spots.length; other++) {
      const target = spots[other];
      if (!target || ownerOf(other) === player) continue;
      const [tx, ty] = target;
      const { mass: weight } = UNITS[kinds[other]];
      if (kind === CATAPULT) {
        const middle = Math.sqrt(tx * tx + ty * ty) || 1;
        for (const inner of drops) {
          const [wx, wy] = [tx - (tx / middle) * inner - x, ty - (ty / middle) * inner - y];
          const way = Math.sqrt(wx * wx + wy * wy);
          if (way < 110 || way >= FLIGHT_LENGTH) continue;
          const near = 1 - Math.max(0, inner - radiusOf(state, other)) / BLAST_RADIUS;
          const push = (BLAST_SPEED * (0.35 + 0.65 * near)) / weight;
          const goes = (push * push) / FRICTION / 2 / Math.max(20, radius - middle);
          ideas.push({ shot: toShot(piece, (wx / FLIGHT_LENGTH) * FULL_PULL, (wy / FLIGHT_LENGTH) * FULL_PULL), hope: Math.min(1.3, goes) });
        }
        continue;
      }
      const [ax, ay] = [tx - x, ty - y];
      const away = Math.sqrt(ax * ax + ay * ay) || 1;
      const reach = radiusOf(state, piece) + radiusOf(state, other);
      for (const side of sides) {
        // Aimed so far beside its middle; the knock sends it along the line between the two
        const off = side * reach;
        if (Math.abs(off) >= away) continue;
        const ahead = Math.sqrt(away * away - off * off);
        const [dx, dy] = [(ax * ahead - ay * off) / away / away, (ay * ahead + ax * off) / away / away];
        const cos = Math.sqrt(1 - side * side);
        const gap = Math.max(0, ahead - reach * cos);
        const [px, py] = [x + dx * gap, y + dy * gap];
        const [nx, ny] = [(tx - px) / reach, (ty - py) / reach];
        const room = Math.max(20, toEdge(tx, ty, nx, ny, radius));
        for (const pull of pulls) {
          const square = (speed * pull) ** 2 - 2 * FRICTION * gap;
          if (square <= 0) continue;
          const push = ((1 + BOUNCE) * Math.sqrt(square) * cos * mass) / (mass + weight);
          const goes = (push * push) / FRICTION / 2 / room;
          ideas.push({ shot: toShot(piece, dx * pull * FULL_PULL, dy * pull * FULL_PULL), hope: Math.min(1.3, goes) - (1 - pull) * 0.05 });
        }
      }
    }
  }
  return ideas;
}

function findRetreats(state: State, player: number): Idea[] {
  const ideas: Idea[] = [];
  state.spots.forEach((spot, piece) => {
    if (!spot || ownerOf(piece) !== player) return;
    const [x, y] = spot;
    const away = Math.sqrt(x * x + y * y);
    if (away < 250) return;
    for (const part of [0.4, 0.75, 1]) {
      const way = away * part;
      const kind = state.kinds[piece];
      const pull = kind === CATAPULT ? way / FLIGHT_LENGTH : Math.min(1, Math.sqrt(way * 2 * FRICTION) / UNITS[kind].speed);
      ideas.push({ shot: toShot(piece, (-x / away) * pull * FULL_PULL, (-y / away) * pull * FULL_PULL), hope: 0.6 + (away / state.radius) * 0.4 });
    }
  });
  return ideas;
}

const byHope = (a: Idea, b: Idea) => b.hope - a.hope;

/** What it is like for a player once a position has settled: also the sand that goes next */
function worthOf(before: State, after: State, player: number, style: Style): number {
  return judge(before, player, after.spots, style);
}

export function thinkAhead(state: State, player: number, { random, isPastDeadline, style = {} }: { random: () => number; isPastDeadline: () => boolean; style?: Style }): Shot | null {
  const ideas = [...findIdeas(state, player, SIDES, PULLS, DROPS), ...findRetreats(state, player)]
    .filter(({ shot }) => isAllowed(state, player, shot))
    .sort(byHope).slice(0, TRIES);
  if (!ideas.length) return null;

  let tried: { shot: Shot; after: State; value: number; sum: number; times: number }[] = [];
  for (const { shot } of ideas) {
    if (tried.length > 0 && isPastDeadline()) break;
    const after = engine.apply(state, player, shot);
    tried.push({ shot, after, value: worthOf(state, after, player, style), sum: 0, times: 0 });
  }
  tried.sort((a, b) => b.value - a.value);
  tried = tried.slice(0, KEEP);

  /** After everybody else has answered as they like best */
  const answered = (after: State): number => {
    let now = after;
    const plain = worthOf(state, after, player, style);
    for (let i = 0; i < playerCountOf(state) && !engine.result(now); i++) {
      const side = now.turn;
      const own = side === player;
      if (own && now.count !== state.count + 1) break;
      if (own && i > 0) break;
      const replies = findIdeas(now, side, [0, -0.45, 0.45], [1], [130]).sort(byHope).slice(0, REPLIES);
      let best: State | null = null;
      let most = -Infinity;
      for (const { shot } of replies) {
        if (!isAllowed(now, side, shot)) continue;
        const { spots } = simulate(now.spots, now.kinds, shot, groundOf(now));
        const value = judge(now, side, spots, {});
        if (value > most) { most = value; best = { ...now, spots }; replyShot = shot; }
        if (isPastDeadline()) break;
      }
      if (!best) break;
      now = engine.apply(now, side, replyShot!);
    }
    return SURE * worthOf(state, now, player, style) + (1 - SURE) * plain;
  };
  let replyShot: Shot | null = null;

  for (let round = 0; round < ROUNDS; round++) {
    for (const one of tried) {
      if (isPastDeadline()) break;
      const after = round === 0 ? one.after : engine.apply(state, player, sureOf(state, player, shaken(one.shot, HAND * 1.5, random), one.shot));
      one.sum += answered(after);
      one.times += 1;
    }
    if (isPastDeadline()) break;
    tried.sort((a, b) => b.sum / b.times - a.sum / a.times);
    tried = tried.slice(0, Math.max(2, Math.ceil(tried.length * (T.halve ?? 0.6))));
  }
  const valueOf = (one: (typeof tried)[number]) => (one.times ? one.sum / one.times : -Infinity);
  tried.sort((a, b) => valueOf(b) - valueOf(a));
  return tried[0].shot;
}
const sureOf = (state: State, player: number, shot: Shot, other: Shot) => (isAllowed(state, player, shot) ? shot : other);
void radiusIn; void ({} as Spot);
