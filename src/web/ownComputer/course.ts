/**
 * One of the many games, as far as it is known: where it began and every move since. Positions
 * are worked out from that when somebody looks, so that hundreds of games take little room.
 */

import type { OpenGame } from '../../bots/openGame';
import type { Move } from '../../bots/sandbox/messages';
import { seatOf } from '../../bots/series';

/** The place at the table of whoever won, or how else it stands */
export type Outcome = number | 'playing' | 'draw' | 'foul' | 'stopped';

let lastId = 0;

export class Course {
  /** Never the same again, also when the games begin anew */
  readonly id = ++lastId;
  readonly moves: Move[] = [];
  outcome: Outcome = 'playing';
  /** Why it ended */
  reason = '';
  private readonly states: unknown[];

  constructor(
    readonly game: OpenGame,
    readonly players: number,
    /** Counts from 0; with every game everybody changes seats */
    readonly number: number,
    start: unknown
  ) {
    this.states = [start];
  }

  /** The position after so many moves */
  at(step: number): unknown {
    while (this.states.length <= step) {
      const { player, action } = this.moves[this.states.length - 1];
      this.states.push(this.game.apply(this.states[this.states.length - 1], player, action));
    }
    return this.states[step];
  }

  /** Nobody is looking any more */
  forget(): void {
    this.states.length = 1;
  }

  /** What belongs to each place at the table, in the order of play */
  inOrder<T>(byPlace: T[]): T[] {
    const ordered: T[] = [];
    byPlace.forEach((value, place) => (ordered[seatOf(this.number, this.players, place)] = value));
    return ordered;
  }

  /** Whose place at the table a player of this game has */
  placeOf(player: number): number {
    return this.inOrder(Array.from({ length: this.players }, (_, place) => place))[player];
  }
}
