/**
 * Looks ahead for the master of games for two where everything lies open: every answer to every
 * answer, one turn deeper each time, leaving out what neither side would let happen.
 *
 * No React, and nothing about any one game.
 */

import type { Branch, LookOptions } from './tree';

/** Turns to look at after its own; time runs out long before that but at the very end */
const MAX_DEPTH = 12;

interface Node<P, A> extends Branch<P, A> {
  /** What may come from here, best first for whoever is next; null while nobody looked */
  nodes: Node<P, A>[] | null;
  /** What came of it when it was last looked at, for whoever does it */
  value: number;
}

class OutOfTime extends Error {}

/**
 * `branches` with the best for `player` first, as far as there was time to look. It looks no
 * further once it saw `looks` positions with all that may come next.
 */
export function lookDeep<P, A>(
  player: number,
  branches: Branch<P, A>[],
  grow: (position: P, turn: number) => Branch<P, A>[],
  { looks, isPastDeadline }: LookOptions
): Branch<P, A>[] {
  let seen = 0;
  const plant = (turn: number, all: Branch<P, A>[]): Node<P, A>[] =>
    all
      .map(branch => ({ ...branch, nodes: null, value: branch.chances[turn] }))
      .sort((a, b) => b.value - a.value);

  /** How likely `turn` is to win here, at least when that lies between `least` and `most` */
  const see = (node: Node<P, A>, turn: number, depth: number, least: number, most: number) => {
    if (node.turn === null || depth === 0) return node.chances[turn];
    if (node.turn !== turn) return 1 - seeBest(node, 1 - turn, depth, 1 - most, 1 - least);
    return seeBest(node, turn, depth, least, most);
  };
  const seeBest = (
    node: Node<P, A>,
    turn: number,
    depth: number,
    least: number,
    most: number
  ): number => {
    if (node.nodes === null) {
      if (++seen > looks || isPastDeadline()) throw new OutOfTime();
      node.nodes = plant(turn, grow(node.after, turn));
    }
    const { nodes } = node;
    if (depth === 1) return nodes[0].value;
    let best = -Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const value = see(nodes[i], turn, depth - 1, least, most);
      if (value <= best) continue;
      best = value;
      if (value > least) least = value;
      if (least >= most) {
        // Whatever refuted this once is worth trying first the next time
        nodes.unshift(...nodes.splice(i, 1));
        break;
      }
    }
    return best;
  };

  let first = plant(player, branches);
  try {
    for (let depth = 1; first.length > 1 && depth <= MAX_DEPTH; depth++) {
      const seenNow: Node<P, A>[] = [];
      let least = -Infinity;
      for (const node of first) {
        const value = see(node, player, depth, least, Infinity);
        seenNow.push({ ...node, value });
        least = Math.max(least, value);
      }
      first = seenNow.sort((a, b) => b.value - a.value);
    }
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
  }
  return first;
}
