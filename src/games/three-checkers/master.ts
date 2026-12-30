/**
 * How the master thinks: it tells how likely everybody is to win from what it learned in its games
 * against itself, one mind for each board and number of players, and looks ahead along what
 * everybody likes best. The ladders it builds, and those it takes away, come of that by themselves.
 */

import type { ThinkingOptions } from '../types';
import { Net, foresee, readNet } from '../net';
import { Branch, lookAhead } from '../tree';
import { Move, State, starOf } from './engine';
import { LEARNED } from './learned';
import type { Side, Star } from './star';

/** Looks at what may come before it answers; phones run out of time first */
const LOOKS = 1500;
/** Only the moves that bring the most by themselves are looked at, and only the best looked into */
const MOVES = 16;
const WAYS = 12;

const NOBODY = -1;

interface Position {
  /** Who is in each hole, or NOBODY */
  owners: number[];
  /** The holes of each player's pieces */
  holes: number[][];
  /** Pieces of each player in their goal, and steps from its point, all together */
  inGoal: number[];
  steps: number[];
  movesLeft: number;
  /** What the net carries along */
  sums: number[];
}

/** A move that is not made before somebody looks further */
interface After {
  before: Position;
  player: number;
  move: Move;
  sums: number[];
}

/** What never changes on one board, laid out so that it is quick to look up */
interface Ground {
  star: Star;
  net: Net;
  sides: readonly Side[];
  /** The six neighbours of each hole in a row, NOBODY past the edge */
  around: number[];
  /** For each player and hole, steps to the point of the goal */
  away: number[][];
  /** For each player and hole, how much is left to do from there: more for whoever is far behind */
  costs: number[][];
}

const grounds = new Map<string, Ground>();

function groundOf(state: State): Ground {
  const star = starOf(state);
  const key = `${star.size}-${state.playerCount}`;
  const known = grounds.get(key);
  if (known) return known;
  const sides = star.sides[state.playerCount];
  const away = sides.map(({ goalTip }) =>
    star.holes.map(({ index }) => star.distance(index, goalTip))
  );
  const ground: Ground = {
    star,
    net: readNet(LEARNED[key]),
    sides,
    around: star.neighbours.flatMap(all => all.map(hole => hole ?? NOBODY)),
    away,
    costs: away.map(all => all.map(steps => steps + 0.04 * steps * steps)),
  };
  grounds.set(key, ground);
  return ground;
}

export function thinkAsMaster(
  state: State,
  player: number,
  { isPastDeadline }: Pick<ThinkingOptions, 'isPastDeadline'>
): Move {
  const { playerCount } = state;
  const { star, net, sides, around, away, costs } = groundOf(state);
  const { piecesPerPlayer } = star;
  const holeCount = star.holes.length;
  /** Which search last came by a hole */
  const visited: number[] = new Array(holeCount).fill(0);
  let search = 0;

  const findMoves = ({ owners, holes }: Position, who: number): Move[] => {
    const { isGoal, isOpen } = sides[who];
    const moves: Move[] = [];
    for (const from of holes[who]) {
      const mayStop = isGoal[from] ? isGoal : isOpen;
      search++;
      visited[from] = search;
      const jumped = [from];
      for (let i = 0; i < jumped.length; i++) {
        const at = jumped[i] * 6;
        for (let d = 0; d < 6; d++) {
          const over = around[at + d];
          if (over === NOBODY || over === from || owners[over] === NOBODY) continue;
          const landing = around[over * 6 + d];
          if (landing === NOBODY || owners[landing] !== NOBODY || visited[landing] === search) {
            continue;
          }
          visited[landing] = search;
          jumped.push(landing);
          if (mayStop[landing]) moves.push({ from, to: landing });
        }
      }
      for (let d = 0; d < 6; d++) {
        const to = around[from * 6 + d];
        if (to !== NOBODY && owners[to] === NOBODY && mayStop[to]) moves.push({ from, to });
      }
    }
    return moves;
  };

  const isHome = ({ owners, inGoal }: Position, who: number): boolean => {
    if (inGoal[who] * 2 <= piecesPerPlayer) return false;
    for (const hole of sides[who].goalHoles) if (owners[hole] === NOBODY) return false;
    return true;
  };
  /** How it ended for everybody, or null while it goes on */
  const outcomeOf = (position: Position): number[] | null => {
    const all = position.steps.map((_, who) => who);
    const home = all.find(who => isHome(position, who));
    if (home !== undefined) return all.map(who => (who === home ? 1 : 0));
    if (position.movesLeft > 0) return null;
    const { inGoal, steps } = position;
    const worth = all.map(who => inGoal[who] * 1000 - steps[who]);
    const most = Math.max(...worth);
    return all.map(who => (worth[who] < most ? 0 : 1 / worth.filter(w => w === most).length));
  };

  const makeMove = ({ before, player: who, move: { from, to }, sums }: After): Position => {
    const { isGoal } = sides[who];
    const owners = before.owners.slice();
    owners[from] = NOBODY;
    owners[to] = who;
    const holes = before.holes.slice();
    holes[who] = holes[who].map(hole => (hole === from ? to : hole));
    const inGoal = before.inGoal.slice();
    inGoal[who] += Number(isGoal[to]) - Number(isGoal[from]);
    const steps = before.steps.slice();
    steps[who] += away[who][to] - away[who][from];
    return { owners, holes, inGoal, steps, sums, movesLeft: before.movesLeft - 1 };
  };

  /** What the net is told besides: steps to go, about 0 when half way */
  const tell = (steps: number): number => steps / (4 * piecesPerPlayer) - 1;

  const growFrom = (position: Position, who: number): Branch<After, Move>[] => {
    const { steps, movesLeft, sums } = position;
    const cost = costs[who];
    let moves = findMoves(position, who);
    if (moves.length > MOVES) {
      moves = moves
        .map(move => ({ move, cost: cost[move.to] - cost[move.from] }))
        .sort((a, b) => a.cost - b.cost)
        .slice(0, MOVES)
        .map(({ move }) => move);
    }
    const next = (who + 1) % playerCount;
    const turnRow = net.rows[holeCount * playerCount + next];
    const told = steps.map(tell);
    const branches = moves.map(move => {
      const { from, to } = move;
      const now = sums.slice();
      const [plus, minus] = [net.rows[to * playerCount + who], net.rows[from * playerCount + who]];
      for (let i = 0; i < now.length; i++) now[i] += plus[i] - minus[i];
      const after: After = { before: position, player: who, move, sums: now };
      // Only a move into a goal, or the very last one, can end the game
      const mayEnd = movesLeft <= 1 || sides.some(({ isGoal }) => isGoal[to]);
      const outcome = mayEnd ? outcomeOf(makeMove(after)) : null;
      if (outcome) return { action: move, after, turn: null, chances: outcome };
      told[who] = tell(steps[who] + away[who][to] - away[who][from]);
      return { action: move, after, turn: next, chances: foresee(net, now, turnRow, told) };
    });
    return branches.sort((a, b) => b.chances[who] - a.chances[who]).slice(0, WAYS);
  };

  const grow = (after: After, who: number) => growFrom(makeMove(after), who);

  const now: Position = {
    owners: state.pieces.map(owner => owner ?? NOBODY),
    holes: sides.map((_, who) => state.pieces.flatMap((o, hole) => (o === who ? [hole] : []))),
    inGoal: [],
    steps: [],
    movesLeft: state.movesLeft,
    sums: [...net.start],
  };
  now.holes.forEach((holes, who) => {
    now.inGoal.push(holes.filter(hole => sides[who].isGoal[hole]).length);
    now.steps.push(holes.reduce((sum, hole) => sum + away[who][hole], 0));
    for (const hole of holes) {
      const row = net.rows[hole * playerCount + who];
      for (let i = 0; i < row.length; i++) now.sums[i] += row[i];
    }
  });
  return lookAhead(player, growFrom(now, player), grow, { looks: LOOKS, isPastDeadline });
}
