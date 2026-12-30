/**
 * Who will win from here? Nobody wrote that down: the computer played against itself and against
 * the other computers, and a small net learned it from how those games ended. learned.ts holds
 * that.
 *
 * It only ever sees one side's knowledge: the own army, and of the others where their pieces
 * stand and what each of them may be.
 */

import { Net, Sight, readNet } from '../sight';
import type { Chances } from './beliefs';
import { eachVisitor } from './computer';
import { NOBODY, QUIET_LIMIT, homeOf, isHeld, reachFrom, sideOf } from './engine';
import { LEARNED_THREE, LEARNED_TWO } from './learned';
import { ARMY_SIZE, CENTRE, GROUND, isCamp, mapFor } from './map';
import { BOMB, FLAG, KINDS, KIND_COUNTS, MINE, SAPPER, canMove, clash } from './pieces';

const KIND_TOTAL = KINDS.length;
const [SAPPER_KIND, BOMB_KIND, MINE_KIND, FLAG_KIND] = [SAPPER, BOMB, MINE, FLAG].map(kind =>
  KINDS.indexOf(kind)
);
/** What it is told of a rival's piece: that it is there, and how likely it is one of these */
const ASPECTS = [
  [FLAG_KIND],
  [MINE_KIND],
  [BOMB_KIND],
  [SAPPER_KIND],
  // 司令 to 師長, and 旅長 to 營長
  [0, 1, 2],
  [3, 4, 5],
];
/** Worth of taking each kind, in the order of KINDS */
const PRIZE = [1, 0.7, 0.5, 0.35, 0.25, 0.2, 0.14, 0.1, 0.18, 0.35, 0.2, 2];
/** The part of that which is left when both go */
const PRIZE_IF_BOTH = 0.5;
/** Chances smaller than this are left out */
const LEAST = 0.004;
/** Steps of the count that are told apart */
const NEAR_END = [3, 6, 10, 15, 22, 30, 40, 50];
const LEAD = 4;
/** What a piece has shown the others: nothing, that it moves, that it wins */
const SHOWN = 3;

/** What attacking `kind` with each kind brings: 1 when it wins or takes both off the board */
const BEATEN_BY = [...KINDS].map(kind =>
  [...KINDS].map(other => (canMove(other) && clash(other, kind) !== 'defender' ? 1 : 0))
);
const PRIZES = [...KINDS].map(kind =>
  [...KINDS].map((other, i) => {
    const left = canMove(kind) ? clash(kind, other) : 'defender';
    return left === 'attacker' ? PRIZE[i] : left === 'none' ? PRIZE_IF_BOTH * PRIZE[i] : 0;
  })
);

/** Where each kind of thing it sees begins */
function plan(sides: number) {
  const { nodes } = mapFor(sides);
  const rivals = sides - 1;
  const others = KIND_TOTAL * nodes;
  const shown = others + rivals * (ASPECTS.length + 1) * nodes;
  const threats = shown + KIND_TOTAL * SHOWN;
  const prizes = threats + KIND_TOTAL * rivals * 2;
  const flags = prizes + KIND_TOTAL * 2;
  const risks = flags + 2;
  const left = risks + rivals * 2;
  const kinds = left + sides * (ARMY_SIZE + 1);
  const leads = kinds + rivals * KIND_TOTAL;
  const taken = leads + ((sides * rivals) / 2) * (2 * LEAD + 1);
  const turn = taken + sides;
  const out = turn + sides;
  const open = out + sides;
  const count = open + sides;
  return {
    nodes,
    ...{ others, shown, threats, prizes, flags, risks, left, kinds, leads, taken, turn, out },
    ...{ open, count, total: count + NEAR_END.length + 1 },
  };
}

/** What one side can tell about a position, and what it can imagine to come of it */
export interface Knowledge {
  me: number;
  /** The kinds of the own army, by slot, in the order of KINDS */
  own: number[];
  chances: Chances;
  board: number[];
  out: boolean[];
  taken: number[];
  quiet: number;
  turn: number;
  /** Clashes won so far, by piece */
  wins: number[];
  /** Whose flag everybody can see */
  isOpen: boolean[];
}

class Mind {
  private readonly plan: ReturnType<typeof plan>;
  private readonly sight: Sight;
  /** Points as the viewer counts them, their own ground first */
  private readonly turned: number[][];

  constructor(
    private readonly sides: number,
    net: Net
  ) {
    this.plan = plan(sides);
    this.sight = new Sight(net, this.plan.total);
    const seat = (side: number, me: number) => (side - me + sides) % sides;
    this.turned = Array.from({ length: sides }, (_, me) =>
      Array.from({ length: this.plan.nodes }, (__, node) =>
        node >= CENTRE
          ? CENTRE + seat(node - CENTRE, me)
          : seat(Math.floor(node / GROUND), me) * GROUND + (node % GROUND)
      )
    );
  }

  private look(position: Knowledge): void {
    const { sides, sight, plan: at } = this;
    const { me, own, chances, board, out, turn, wins, taken } = position;
    const places = this.turned[me];
    const seatOf = (side: number) => (side - me + sides) % sides;
    const isOwnTurn = turn === me ? 1 : 0;
    const left = out.map(() => 0);
    let flag = 0;
    const raise = (i: number, value: number) => {
      if (value > LEAST) sight.raise(i, value);
    };

    sight.begin();
    for (let node = 0; node < board.length; node++) {
      const piece = board[node];
      if (piece === NOBODY) continue;
      const seat = seatOf(sideOf(piece));
      left[seat] += 1;
      if (seat > 0) {
        this.lookAtRival(chances[piece], at.others, seat - 1, places[node]);
        continue;
      }
      const kind = own[piece % ARMY_SIZE];
      sight.add(kind * at.nodes + places[node], 1);
      const shows = wins[piece] > 0 ? 2 : homeOf(piece) !== node ? 1 : 0;
      sight.add(at.shown + kind * SHOWN + shows, 1);
      if (!isCamp(node)) {
        const isFlag = kind === FLAG_KIND;
        const beaten = BEATEN_BY[kind];
        eachVisitor(position, node, me, isFlag, rival => {
          let danger = 0;
          const row = chances[rival];
          for (let k = 0; k <= BOMB_KIND; k++) danger += row[k] * beaten[k];
          const from = seatOf(sideOf(rival)) - 1;
          const isNext = sideOf(rival) === turn ? 1 : 0;
          const base = isFlag ? at.risks : at.threats + kind * (sides - 1) * 2;
          raise(base + from * 2 + isNext, danger);
        });
      }
      if (kind >= MINE_KIND || isHeld(position, node)) continue;
      for (const to of reachFrom(position, node, kind === SAPPER_KIND)) {
        const rival = board[to];
        if (rival === NOBODY) continue;
        const row = chances[rival];
        const prizes = PRIZES[kind];
        let prize = 0;
        for (let k = 0; k < KIND_TOTAL; k++) prize += row[k] * prizes[k];
        raise(at.prizes + kind * 2 + isOwnTurn, prize);
        flag = Math.max(flag, row[FLAG_KIND]);
      }
    }
    raise(at.flags + isOwnTurn, flag);

    let pair = at.leads + LEAD;
    for (let seat = 0; seat < sides; seat++) {
      const side = (me + seat) % sides;
      sight.add(at.left + seat * (ARMY_SIZE + 1) + left[seat], 1);
      if (taken[side] > 0) sight.add(at.taken + seat, taken[side] / 20);
      if (out[side]) sight.add(at.out + seat, 1);
      if (position.isOpen[side]) sight.add(at.open + seat, 1);
      for (let other = seat + 1; other < sides; other++) {
        const lead = taken[side] - taken[(me + other) % sides];
        sight.add(pair + Math.max(-LEAD, Math.min(LEAD, lead)), 1);
        pair += 2 * LEAD + 1;
      }
    }
    sight.add(at.turn + seatOf(turn), 1);
    const count = QUIET_LIMIT - position.quiet;
    for (let i = 0; i < NEAR_END.length; i++) {
      if (count <= NEAR_END[i]) sight.add(at.count + i, 1);
    }
    sight.add(at.count + NEAR_END.length, count / QUIET_LIMIT);
  }

  private lookAtRival(row: number[], begin: number, rival: number, place: number): void {
    const { sight, plan: at } = this;
    let spot = begin + rival * (ASPECTS.length + 1) * at.nodes + place;
    sight.add(spot, 1);
    for (const kinds of ASPECTS) {
      spot += at.nodes;
      let chance = 0;
      for (const kind of kinds) chance += row[kind];
      if (chance > LEAST) sight.add(spot, chance);
    }
    const kinds = at.kinds + rival * KIND_TOTAL;
    for (let k = 0; k < KIND_TOTAL; k++) {
      if (row[k] > 0) sight.add(kinds + k, row[k] / KIND_COUNTS[k]);
    }
  }

  /** Keep a position to tell others by: quick for all that are much like it */
  remember(position: Knowledge): void {
    this.look(position);
    this.sight.remember();
  }

  /** How likely each is to win, the viewer first and then as they play; last a draw */
  foresee(position: Knowledge): number[] {
    this.look(position);
    return this.sight.answer();
  }
}

const minds = new Map<number, Mind>();

export function mindFor(sides: number): Mind {
  const known = minds.get(sides);
  if (known) return known;
  const mind = new Mind(sides, readNet(sides === 2 ? LEARNED_TWO : LEARNED_THREE));
  minds.set(sides, mind);
  return mind;
}
