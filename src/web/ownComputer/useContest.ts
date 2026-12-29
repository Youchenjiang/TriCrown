/**
 * Many games between whoever sits at the table, played in the sandbox
 */

import { useEffect, useRef, useState } from 'react';
import type { Habits } from '../../bots/character';
import { Series, countLanes, startSeries } from '../../bots/sandbox/host';
import type { Mistake, Sitter } from '../../bots/sandbox/messages';
import { Course, Outcome } from './course';
import type { OwnTable } from './tables';

const NOTHING_TO_RUN: Mistake = { message: '先貼上程式，或選一個範例', line: null, turn: null };

/** What a computer of one's own is made of: a program, or habits */
export type Own = { code: string } | { habits: Habits };

export const isMissing = (own: Own, sitters: Sitter[]): boolean =>
  sitters.includes('own') && 'code' in own && own.code.trim() === '';

export function useContest(table: OwnTable, sitters: Sitter[], own: Own) {
  const [isRunning, setIsRunning] = useState(false);
  /** By game, in the order they began */
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  /** Games to play, as it was when they began */
  const [total, setTotal] = useState(0);
  /** Changes with every time they are begun */
  const [run, setRun] = useState(0);
  const [mistake, setMistake] = useState<Mistake | null>(null);
  const [isUnreachable, setIsUnreachable] = useState(false);
  /** Everything about them, too much for drawing anew with every move */
  const courses = useRef<Course[]>([]);
  const series = useRef<Series | null>(null);

  const showOutcomes = () => {
    const known = courses.current;
    // Side by side, a later game may be heard of first: it waits for those before it
    const gap = known.findIndex(course => !course);
    setOutcomes(known.slice(0, gap < 0 ? undefined : gap).map(({ outcome }) => outcome));
  };
  const end = () => {
    series.current = null;
    courses.current.forEach(course => {
      if (course.outcome === 'playing') course.outcome = 'stopped';
    });
    showOutcomes();
    setIsRunning(false);
  };
  const stop = () => {
    series.current?.stop();
    end();
  };

  const start = (games: number) => {
    stop();
    setIsUnreachable(false);
    const isEmpty = isMissing(own, sitters);
    setMistake(isEmpty ? NOTHING_TO_RUN : null);
    if (isEmpty) return;
    const { game, board, players } = table;
    setIsRunning(true);
    /** The last games stay in sight until the first new one, so that the page keeps its height */
    const known: Course[] = [];
    const request = {
      code: '',
      ...own,
      gameId: game.id,
      board,
      sitters,
      games,
      lanes: countLanes(),
    };
    series.current = startSeries(request, message => {
      if (message.type === 'begin') {
        const { gameNumber } = message;
        known[gameNumber] = new Course(game, players, gameNumber, message.start);
        if (known[0] && courses.current !== known) {
          courses.current = known;
          setTotal(games);
          setRun(before => before + 1);
        }
        showOutcomes();
      } else if (message.type === 'moves') {
        known[message.gameNumber].moves.push(...message.moves);
      } else if (message.type === 'game') {
        const { winner, foul, reason } = message.report;
        const course = known[message.gameNumber];
        course.outcome = foul !== null ? 'foul' : winner === null ? 'draw' : course.placeOf(winner);
        course.reason = reason;
        showOutcomes();
        if (message.mistake) setMistake(first => first ?? message.mistake);
      } else if (message.type === 'done' || message.type === 'unreachable') {
        setIsUnreachable(message.type === 'unreachable');
        end();
      }
    });
  };

  // What was counted belongs to whoever played, and to the game
  const { game, players } = table;
  const [who, what] = [sitters.join(), JSON.stringify(own)];
  useEffect(() => {
    stop();
    courses.current = [];
    setOutcomes([]);
    setMistake(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, players, who, what]);
  useEffect(() => () => series.current?.stop(), []);

  return { isRunning, outcomes, total, run, courses, mistake, isUnreachable, start, stop };
}
