/**
 * The computer tries shots out before it takes one, as a person does in their head, and its hand
 * is not quite steady: the easier the level, the more it shakes and the less it tries. The hard
 * one also thinks of what the others will answer, and the master knows where that leads.
 */

import type { AnyLevel, ThinkingOptions } from '../types';
import { thinkAhead } from './ahead';
import { Action, State, engine, groundOf, isAllowed, isPreparing, playerCountOf } from './engine';
import { judge } from './judge';
import { thinkAsMaster } from './master';
import { PERSONALITIES, WAYS, personalityOf } from './personalities';
import { FLIGHT_LENGTH, FRICTION, FULL_PULL, Shot, simulate } from './physics';
import { CIRCLES, TEAMS, Team, countKind, mirror } from './places';
import { shaken, toShot } from './shots';
import { CATAPULT, MOST_OF_A_KIND, SIZE, UNITS, ownerOf } from './units';

interface Skill {
  /** Shots it tries out, unless it thinks ahead */
  tries: number;
  /** How far off the way and the strength usually are, as a part */
  hand: number;
}
const SKILLS: Record<AnyLevel, Skill> = {
  easy: { tries: 4, hand: 0.2 },
  normal: { tries: 20, hand: 0.08 },
  hard: { tries: 20, hand: 0.014 },
  master: { tries: 20, hand: 0.008 },
};

/** Shots worth a thought: at every rival from several sides, and back towards the middle */
function findShots(state: State, player: number): Shot[] {
  const shots: Shot[] = [];
  Array.from({ length: SIZE }, (_, i) => player * SIZE + i).forEach(piece => {
    const kind = state.kinds[piece];
    const unit = UNITS[kind];
    const spot = state.spots[piece];
    if (!spot) return;
    const [x, y] = spot;
    const aim = (tx: number, ty: number, strength: number) => {
      const length = Math.sqrt((tx - x) ** 2 + (ty - y) ** 2);
      if (length < 1) return;
      shots.push(toShot(piece, ((tx - x) / length) * strength, ((ty - y) / length) * strength));
    };
    state.spots.forEach((target, other) => {
      if (!target || ownerOf(other) === player) return;
      const [tx, ty] = target;
      const length = Math.sqrt((tx - x) ** 2 + (ty - y) ** 2);
      if (kind === CATAPULT) {
        // Down on the inner side, so that everybody is pushed outwards
        const middle = Math.sqrt(tx * tx + ty * ty) || 1;
        [120, 230].forEach(inner => {
          const lx = tx - (tx / middle) * inner;
          const ly = ty - (ty / middle) * inner;
          const way = Math.sqrt((lx - x) ** 2 + (ly - y) ** 2);
          aim(lx, ly, (way / FLIGHT_LENGTH) * FULL_PULL);
        });
        return;
      }
      const reach = unit.radius + UNITS[state.kinds[other]].radius;
      const [sx, sy] = [-(ty - y) / length, (tx - x) / length];
      [0, -0.35, 0.35, -0.7, 0.7].forEach(side => {
        [1, 0.75, 0.5].forEach(strength =>
          aim(tx + sx * side * reach, ty + sy * side * reach, FULL_PULL * strength)
        );
      });
    });
    // Away from the edge
    const away = Math.sqrt(x * x + y * y);
    if (away > 350) {
      const way = away * 0.7;
      const part =
        kind === CATAPULT ? way / FLIGHT_LENGTH : Math.sqrt(way * 2 * FRICTION) / unit.speed;
      aim(0, 0, FULL_PULL * Math.min(1, part));
    }
  });
  return shots.filter(shot => isAllowed(state, player, shot));
}

/** Anything that is allowed, wherever there is a circle */
function anyTeam(random: () => number): Team {
  const free = CIRCLES.map((_, circle) => circle);
  const team: Team = [];
  while (team.length < SIZE) {
    const kind = Math.floor(random() * UNITS.length);
    if (countKind(team, kind) === MOST_OF_A_KIND) continue;
    team.push([free.splice(Math.floor(random() * free.length), 1)[0], kind]);
  }
  return team;
}

/**
 * The easy one takes what comes, the normal one knows what goes well together, and the others
 * bring what goes with a personality, which they have from then on
 */
function chooseTeam(
  level: AnyLevel,
  playerCount: number,
  { random, character }: Pick<ThinkingOptions, 'random' | 'character'>
): Team {
  if (level === 'easy') return anyTeam(random);
  const one = <T>(list: readonly T[], part = random()): T => list[Math.floor(part * list.length)];
  if (level === 'normal') return one(TEAMS).map(([circle, kind]) => [circle, kind]);
  const personality = character ? one(WAYS[character.animal], character.mood) : one(PERSONALITIES);
  const team = one(personality[level][playerCount].teams);
  return random() < 0.5 ? mirror(team) : team.map(([circle, kind]) => [circle, kind]);
}

/** Tries a few shots out, whichever come to mind, and takes the best one */
function chooseShot(
  view: State,
  player: number,
  tries: number,
  { random, isPastDeadline, style = {} }: ThinkingOptions
): Shot {
  const ground = groundOf(view);
  const found = findShots(view, player);
  const shots = found.length > 0 ? found : (engine.legalActions(view, player) as Shot[]);
  for (let i = shots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shots[i], shots[j]] = [shots[j], shots[i]];
  }

  const tried: { shot: Shot; value: number }[] = [];
  for (const shot of shots.slice(0, tries)) {
    if (tried.length > 0 && isPastDeadline()) break;
    const { spots } = simulate(view.spots, view.kinds, shot, ground);
    tried.push({ shot, value: judge(view, player, spots, style) });
  }
  return tried.sort((a, b) => b.value - a.value)[0].shot;
}

export function chooseAction(
  view: State,
  player: number,
  level: AnyLevel,
  options: ThinkingOptions
): Action {
  const { random } = options;
  if (isPreparing(view)) {
    return { team: chooseTeam(level, playerCountOf(view), options) };
  }
  const { tries, hand } = SKILLS[level];
  let best: Shot | null = null;
  if (level === 'hard' || level === 'master') {
    const think = level === 'master' ? thinkAsMaster : thinkAhead;
    const way =
      (!options.style && personalityOf(view, player)?.[level][playerCountOf(view)]) || null;
    best = think(view, player, hand, way, options);
  }
  best ??= chooseShot(view, player, tries, options);
  const taken = shaken(best, hand, random);
  return isAllowed(view, player, taken) ? taken : best;
}
