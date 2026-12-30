/**
 * Looks ahead for the master of games where everything lies open. It keeps a tree of what may
 * come, and at every look follows it down along what each player in turn likes best so far, then
 * adds what may come from there. What it thinks of a move is the average of all that came of it,
 * so with three players it does not stake everything on one answer of the others.
 *
 * No React, and nothing about any one game.
 */

/** Something a player may do, and what it leads to */
export interface Branch<P, A> {
  action: A;
  after: P;
  /** Who plays next, or null once it is over */
  turn: number | null;
  /** How likely every player is to win from there */
  chances: number[];
}

interface Node<P, A> extends Branch<P, A> {
  /** What may come from here, or null while nobody looked */
  nodes: Node<P, A>[] | null;
  /** How promising it looked at first, next to the others; all together are 1 */
  promise: number;
  /** Over all looks that came through here, and how many those were */
  sums: number[];
  looks: number;
}

/** How much it looks at what only looked promising, next to what turned out well */
const CURIOSITY = 0.3;
/** Chances that lie this far apart make one about three times as promising as the other */
const APART = 0.05;

export interface LookOptions {
  /** How often to look at most */
  looks: number;
  isPastDeadline: () => boolean;
}

/**
 * The best of `branches`, all that `player` may do now. `grow` gives everything that whoever is
 * next may do in a position. With no time at all it is what looks best at first.
 */
export function lookAhead<P, A>(
  player: number,
  branches: Branch<P, A>[],
  grow: (position: P, turn: number) => Branch<P, A>[],
  { looks, isPastDeadline }: LookOptions
): A {
  const plant = (turn: number, all: Branch<P, A>[]): Node<P, A>[] => {
    const best = Math.max(...all.map(({ chances }) => chances[turn]));
    const promises = all.map(({ chances }) => Math.exp((chances[turn] - best) / APART));
    const sum = promises.reduce((a, b) => a + b, 0);
    return all.map((branch, i) => ({
      ...branch,
      nodes: null,
      promise: promises[i] / sum,
      sums: [...branch.chances],
      looks: 0,
    }));
  };

  const first = plant(player, branches);
  for (let look = 0; look < looks && first.length > 1 && !isPastDeadline(); look++) {
    const way: Node<P, A>[] = [];
    let nodes: Node<P, A>[] | null = first;
    let turn: number | null = player;
    let seen = look;
    while (nodes !== null && turn !== null) {
      const node: Node<P, A> = follow(nodes, turn, seen);
      way.push(node);
      ({ nodes, turn, looks: seen } = node);
    }
    const last = way[way.length - 1];
    let { chances } = last;
    if (turn !== null) {
      const all = grow(last.after, turn);
      if (all.length > 0) {
        last.nodes = plant(turn, all);
        chances = bestFor(turn, last.nodes);
      } else {
        // Nothing to do there, which hardly ever happens: it is worth what it looked like
        last.turn = null;
      }
    }
    for (const node of way) {
      node.looks++;
      for (let p = 0; p < chances.length; p++) node.sums[p] += chances[p];
    }
  }
  return first.reduce((best, node) =>
    node.looks > best.looks ||
    (node.looks === best.looks && averageOf(node, player) > averageOf(best, player))
      ? node
      : best
  ).action;
}

const averageOf = <P, A>({ sums, looks }: Node<P, A>, player: number) => sums[player] / (looks + 1);

function follow<P, A>(nodes: Node<P, A>[], turn: number, seen: number): Node<P, A> {
  const eager = CURIOSITY * Math.sqrt(seen + 1);
  let best = nodes[0];
  let most = -Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const times = node.looks + 1;
    const value = (node.sums[turn] + eager * node.promise) / times;
    if (value > most) {
      most = value;
      best = node;
    }
  }
  return best;
}

function bestFor<P, A>(turn: number, nodes: Node<P, A>[]): number[] {
  let best = nodes[0].chances;
  for (const { chances } of nodes) if (chances[turn] > best[turn]) best = chances;
  return best;
}
