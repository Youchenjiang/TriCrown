/**
 * A game a few moves old, so that the board is not empty before anything is played
 */

import { Referee } from '../../bots/referee';
import { Course } from './course';
import type { OwnTable } from './tables';

const MOVES = 12;

export function createSample({ game, players }: OwnTable): Course {
  const referee = new Referee(game, players, Math.random);
  const course = new Course(game, players, 0, referee.state);
  for (let i = 0; i < MOVES && referee.toAct !== null; i++) {
    referee.playComputer(referee.toAct, 'easy', 5);
    course.moves.push(referee.last!);
  }
  return course;
}
