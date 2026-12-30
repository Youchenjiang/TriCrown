/**
 * Who will win from here? Nobody wrote that down: the computer played against itself, and a small
 * net learned it from how those games ended. learned.ts holds that.
 *
 * It sees what stands where, what is still face down, who can take whom, and the count.
 */

import { Net, Sight, readNet } from '../sight';
import { LEARNED_THREE, LEARNED_TWO } from './learned';
import { CLASSIC, COUNT_START, EMPTY, FIRST, Rules, Table, canTake, eachMove } from './table';

/** Steps of the count that are told apart */
const NEAR_END = [3, 6, 10, 15, 22, 30, 40, 50];
const LEAD = 4;
/** More threats than there can be at once */
const MOST_THREATS = 32 * 8;

/** Where each kind of thing it sees begins */
function plan({ rows, cols, sides, counts }: Rules) {
  const kinds = counts.length;
  const places = rows * cols;
  const pool = (kinds + 1) * places;
  const threats = pool + kinds;
  const reach = threats + kinds * kinds * 2 * sides;
  const left = reach + kinds;
  const most = sides === 2 ? 17 : 13;
  const leads = left + sides * most;
  const taken = leads + ((sides * (sides - 1)) / 2) * (2 * LEAD + 1);
  const turn = taken + sides;
  const isIn = turn + sides;
  const count = isIn + sides;
  const total = count + NEAR_END.length + 1;
  return { places, pool, threats, reach, left, most, leads, taken, turn, isIn, count, total };
}

class Mind {
  private readonly plan: ReturnType<typeof plan>;
  private readonly sight: Sight;
  /** Who could take whom, as pairs of places */
  private readonly attackers = new Int8Array(MOST_THREATS);
  private readonly targets = new Int8Array(MOST_THREATS);
  /** Types of the pieces that could take back, by place, one bit each */
  private readonly guards: Uint8Array;

  constructor(
    private readonly rules: Rules,
    net: Net
  ) {
    this.plan = plan(rules);
    this.sight = new Sight(net, this.plan.total);
    this.guards = new Uint8Array(rules.rows * rules.cols);
  }

  /** Everything about a position, seen by the side to play where there are only two */
  private look(table: Table): void {
    const { rules, plan: at, sight } = this;
    const { cells, pool, count } = table;
    const { sides, counts } = rules;
    const kinds = counts.length;
    const isTurned = rules === CLASSIC && table.turn === 1;
    const half = kinds / 2;
    const kindOf = (kind: number) => (isTurned ? (kind < half ? kind + half : kind - half) : kind);
    const sideFrom = (side: number) => (isTurned ? 1 - side : side);
    const turn = isTurned ? 0 : table.turn;

    sight.begin();
    const threats = this.findThreats(table, (kind, ways) =>
      sight.add(at.reach + kindOf(kind), ways / 10)
    );
    for (let place = 0; place < cells.length; place++) {
      const cell = cells[place];
      if (cell === EMPTY) continue;
      const row = cell < FIRST ? 0 : kindOf(cell - FIRST) + 1;
      sight.add(row * at.places + place, 1);
    }
    for (let i = 0; i < threats; i++) {
      const attacker = cells[this.attackers[i]] - FIRST;
      const target = cells[this.targets[i]] - FIRST;
      const from = (rules.sideOf[attacker] - table.turn + sides) % sides;
      const isGuarded = this.canTakeBack(this.guards[this.targets[i]], attacker) ? 1 : 0;
      const pair = kindOf(attacker) * kinds + kindOf(target);
      sight.add(at.threats + (pair * 2 + isGuarded) * sides + from, 1);
    }
    for (let kind = 0; kind < kinds; kind++) {
      if (pool[kind] > 0) sight.add(at.pool + kindOf(kind), pool[kind] / counts[kind]);
    }
    let pair = at.leads + LEAD;
    for (let side = 0; side < sides; side++) {
      const from = sideFrom(side);
      const taken = table.taken[from];
      sight.add(at.left + side * at.most + table.left[from], 1);
      if (taken > 0) sight.add(at.taken + side, taken / 10);
      if (table.isIn[from]) sight.add(at.isIn + side, 1);
      for (let other = side + 1; other < sides; other++) {
        const lead = taken - table.taken[sideFrom(other)];
        sight.add(pair + Math.max(-LEAD, Math.min(LEAD, lead)), 1);
        pair += 2 * LEAD + 1;
      }
    }
    sight.add(at.turn + turn, 1);
    for (let i = 0; i < NEAR_END.length; i++) {
      if (count <= NEAR_END[i]) sight.add(at.count + i, 1);
    }
    sight.add(at.count + NEAR_END.length, count / COUNT_START);
  }

  /** Fills in who could take whom and what is guarded, and tells how many places each can go to */
  private findThreats(table: Table, tellWays: (kind: number, ways: number) => void): number {
    const { sideOf, typeOf } = table.rules;
    const { cells } = table;
    let total = 0;
    this.guards.fill(0);
    for (let from = 0; from < cells.length; from++) {
      if (cells[from] < FIRST) continue;
      const kind = cells[from] - FIRST;
      let ways = 0;
      const visit = (to: number, target: number) => {
        if (target === EMPTY) {
          ways += 1;
        } else if (sideOf[target - FIRST] === sideOf[kind]) {
          this.guards[to] |= 1 << typeOf[kind];
        } else {
          this.attackers[total] = from;
          this.targets[total++] = to;
        }
      };
      eachMove(table, from, visit, true);
      if (ways > 0) tellWays(kind, ways);
    }
    return total;
  }

  /** Whether one of these types could take the piece that just took what they guard */
  private canTakeBack(types: number, attacker: number): boolean {
    const { isClassic, typeOf } = this.rules;
    if (!isClassic || types === 0) return types > 0;
    for (let type = 0; types >> type > 0; type++) {
      if ((types >> type) & 1 && canTake(type, typeOf[attacker])) return true;
    }
    return false;
  }

  /** Keep a position to tell others by: quick for all that are much like it */
  remember(table: Table): void {
    this.look(table);
    this.sight.remember();
  }

  /** How likely each side is to win, and last a draw */
  foresee(table: Table): number[] {
    if (table.isOver) {
      const { sides } = this.rules;
      const winner = table.winner < 0 ? sides : table.winner;
      return Array.from({ length: sides + 1 }, (_, i) => (i === winner ? 1 : 0));
    }
    this.look(table);
    const chances = this.sight.answer();
    if (this.rules === CLASSIC && table.turn === 1) {
      [chances[0], chances[1]] = [chances[1], chances[0]];
    }
    return chances;
  }
}

const minds = new Map<Rules, Mind>();

export function mindFor(rules: Rules): Mind {
  const known = minds.get(rules);
  if (known) return known;
  const mind = new Mind(rules, readNet(rules === CLASSIC ? LEARNED_TWO : LEARNED_THREE));
  minds.set(rules, mind);
  return mind;
}
