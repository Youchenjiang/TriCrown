/**
 * The rules and the interface in words, for a person to hand to any AI
 * Pure TypeScript - NO React dependencies
 */

import { t } from '../i18n';
import type { OpenGame } from './openGame';
import { Referee } from './referee';
import { ANSWER_LIMIT_MS } from './sandbox/limits';

const bullets = (lines: string[]) => lines.map(line => `- ${line}`).join('\n');

/** Small seeded generator, so the example in the guide never changes */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** A turn from the middle of a game, with the long lists cut short */
function drawExample(game: OpenGame, players: number): string {
  const referee = new Referee(game, players, createRandom(3));
  let turn = referee.turnFor(referee.toAct!);
  let isTelling = false;
  while (referee.step < 24 || (referee.step < 60 && !isTelling)) {
    referee.playComputer(referee.toAct!, 'easy', 50);
    if (referee.toAct === null) break; // Some games are short
    const next = referee.turnFor(referee.toAct);
    // Somewhere in the middle, and with something to take in games where pieces are taken
    isTelling =
      !next.sides.some(side => side.isOut) && next.moves.some(move => move.takes || move.knocks);
    if (isTelling || referee.step < 24) turn = next;
  }
  const cut = (list: unknown[] | undefined, shown: number, name: string) => {
    if (!list) return [];
    const lines = list.slice(0, shown).map(item => `    ${JSON.stringify(item)}`);
    if (list.length > shown) lines.push(`    ${t.programs.guide.more(list.length)}`);
    return [`  "${name}": [\n${lines.join(',\n')}\n  ]`];
  };
  const { cells, moves, last, sides, unseen, pieces, attacks, ...rest } = turn;
  const plain = Object.entries(rest).map(([key, value]) => `  "${key}": ${JSON.stringify(value)}`);
  // Different kinds of moves say more than the first few
  const isNew = (move: (typeof moves)[number], i: number) =>
    moves.findIndex(m => Object.keys(m).join() === Object.keys(move).join()) === i;
  const kinds = [...moves.filter(isNew), ...moves.filter((m, i) => !isNew(m, i))];
  return `{\n${[
    ...plain,
    ...cut(cells, 6, 'cells'),
    ...cut(sides, 3, 'sides'),
    ...cut(kinds, 4, 'moves'),
    ...cut(last, 3, 'last'),
    ...cut(unseen, 2, 'unseen'),
    ...cut(pieces, 6, 'pieces'),
    ...cut(attacks, 2, 'attacks'),
  ].join(',\n')}\n}`;
}

/** The rules alone, for whoever plays without writing a program */
export const rulesOf = (game: OpenGame, players: number) =>
  bullets([...game.rules(players), t.programs.guide.order(players), t.programs.guide.neverSkip]);

export const guideFor = (game: OpenGame, players: number): string =>
  t.programs.guide.text({
    game: game.name,
    players,
    rules: rulesOf(game, players),
    fields: game.fields,
    canLookAhead: game.canLookAhead,
    seconds: ANSWER_LIMIT_MS / 1000,
    example: drawExample(game, players),
  });
