/**
 * Every word people read in the app, in Traditional Chinese. This is the language the app is
 * written in: the others have the same shape, and what they leave out is shown in this one.
 *
 * Whatever holds a number or a name is a function, so that each language can put things in the
 * order it needs. How to add a language: docs/TRANSLATING.md.
 */

import {
  animals,
  boards,
  common,
  games,
  home,
  levels,
  marks,
  pastGames,
  play,
  players,
  privacy,
  record,
  replay,
  restart,
  result,
  room,
  ruleCards,
  seats,
  settings,
  sides,
} from './app';
import { armyChess } from './armyChess';
import { checkers } from './checkers';
import { darkChess } from './darkChess';
import { ownComputer } from './ownComputer';
import { programs } from './programs';
import { reversi } from './reversi';
import { tanQi } from './tanQi';
import { xiangqi } from './xiangqi';

/** What the pieces of dark chess and Chinese chess are called, by the character printed on them */
const pieces: Record<string, string> = Object.fromEntries(
  [...'帥仕相俥傌炮兵將士象車馬包卒王砲'].map(character => [character, character])
);

export const zhHant = {
  marks,
  common,
  sides,
  levels,
  animals,
  players,
  games,
  pieces,
  play,
  restart,
  result,
  record,
  replay,
  ruleCards,
  seats,
  boards,
  home,
  settings,
  privacy,
  pastGames,
  room,
  darkChess,
  xiangqi,
  armyChess,
  checkers,
  reversi,
  tanQi,
  ownComputer,
  programs,
};
