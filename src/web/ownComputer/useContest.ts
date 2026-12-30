/**
 * Many games between whoever sits at the table, played in the sandbox
 */

import { useEffect, useRef, useState } from 'react';
import { getLanguage, t } from '../../i18n';
import { Series, countLanes, startSeries } from '../../bots/sandbox/host';
import type { Mistake, Sitter } from '../../bots/sandbox/messages';
import { hasLearned, learn, learnedFor } from '../../games/learning';
import type { PlaceMistake } from '../../store/ownComputer';
import { Course, Outcome } from './course';
import { findMissing } from './sitters';
import type { OwnTable } from './tables';

const nothingToRun = (): Mistake => ({
  message: t.ownComputer.nothingToRun,
  line: null,
  turn: null,
});

export function useContest(table: OwnTable, sitters: Sitter[]) {
  const [isRunning, setIsRunning] = useState(false);
  /** By game, in the order they began */
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  /** Games to play, as it was when they began */
  const [total, setTotal] = useState(0);
  /** Changes with every time they are begun */
  const [run, setRun] = useState(0);
  const [mistake, setMistake] = useState<PlaceMistake | null>(null);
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
    const missing = findMissing(sitters);
    setMistake(missing >= 0 ? { ...nothingToRun(), place: missing } : null);
    if (missing >= 0) return;
    const { game, board, players } = table;
    setIsRunning(true);
    /** The last games stay in sight until the first new one, so that the page keeps its height */
    const known: Course[] = [];
    const { homeId } = table;
    const request = {
      language: getLanguage(),
      gameId: game.id,
      board,
      sitters,
      games,
      lanes: countLanes(),
    };
    const hear = (message: Parameters<Parameters<typeof startSeries>[1]>[0]) => {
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
        if (message.mistake) {
          const wrong = { ...message.mistake, place: course.placeOf(foul!) };
          setMistake(first => first ?? wrong);
        }
      } else if (message.type === 'done' || message.type === 'unreachable') {
        setIsUnreachable(message.type === 'unreachable');
        end();
      }
    };
    const begin = () => {
      const all = learnedFor(homeId);
      const learned = all && { gameId: homeId, all };
      series.current = startSeries({ ...request, ...(learned && { learned }) }, hear);
    };
    if (!sitters.includes('master') || hasLearned(homeId)) {
      begin();
      return;
    }
    let isStopped = false;
    series.current = { stop: () => (isStopped = true) };
    learn(homeId).then(works => {
      if (isStopped) return;
      if (works) begin();
      else hear({ type: 'unreachable' });
    });
  };

  // What was counted belongs to whoever played, and to the game
  const { game, players } = table;
  const who = JSON.stringify(sitters);
  useEffect(() => {
    stop();
    courses.current = [];
    setOutcomes([]);
    setMistake(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, players, who]);
  useEffect(() => () => series.current?.stop(), []);

  return { isRunning, outcomes, total, run, courses, mistake, isUnreachable, start, stop };
}
