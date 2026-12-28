/**
 * Many games of somebody's own computer against each level in turn, played in the sandbox
 */

import { useEffect, useRef, useState } from 'react';
import type { Character } from '../../bots/character';
import { Series, countLanes, startSeries } from '../../bots/sandbox/host';
import type { Mistake, Snapshot } from '../../bots/sandbox/messages';
import { Referee } from '../../bots/referee';
import type { Level } from '../../games/types';
import type { OwnTable } from './tables';

export const GAMES_EACH = 100;
export const LEVELS: Level[] = ['easy', 'normal', 'hard'];
export const LEVEL_NAMES: Record<Level, string> = { easy: '簡單', normal: '普通', hard: '困難' };

/** After so many mistakes the next level would only bring more of them */
const MOST_FOULS = 3;
/** Moves on the board that is shown before anything is played */
const SAMPLE_MOVES = 12;
const NOTHING_TO_RUN: Mistake = { message: '先貼上程式，或選一個範例', line: null, turn: null };

export interface Tally {
  played: number;
  won: number;
  drawn: number;
}
export type Tallies = Partial<Record<Level, Tally>>;

/** A position from an easy game, so that the board is not empty */
function drawSample({ game, players }: OwnTable): Snapshot {
  const referee = new Referee(game, players, Math.random);
  for (let i = 0; i < SAMPLE_MOVES && referee.toAct !== null; i++) {
    referee.playComputer(referee.toAct, 'easy', 5);
  }
  const { last } = referee;
  return { gameId: game.id, players, seat: 0, gameNumber: -1, view: referee.viewFor(0), last };
}

export function useContest(table: OwnTable, own: { code?: string; character?: Character }) {
  const [running, setRunning] = useState<Level | null>(null);
  const [tallies, setTallies] = useState<Tallies>({});
  const [mistake, setMistake] = useState<Mistake | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [isUnreachable, setIsUnreachable] = useState(false);
  const series = useRef<Series | null>(null);

  const stop = () => {
    series.current?.stop();
    series.current = null;
    setRunning(null);
  };

  const play = (index: number) => {
    const level = LEVELS[index];
    const { game, board, players } = table;
    let tally: Tally = { played: 0, won: 0, drawn: 0 };
    let fouls = 0;
    setRunning(level);
    setTallies(all => ({ ...all, [level]: tally }));
    const request = {
      code: own.code ?? '',
      character: own.character,
      gameId: game.id,
      board,
      players,
      level,
      games: GAMES_EACH,
      lanes: countLanes(),
    };
    series.current = startSeries(request, message => {
      if (message.type === 'snapshot') setSnapshot(message.snapshot);
      else if (message.type === 'game') {
        const { outcome } = message.report;
        tally = {
          played: tally.played + 1,
          won: tally.won + Number(outcome === 'win'),
          drawn: tally.drawn + Number(outcome === 'draw'),
        };
        setTallies(all => ({ ...all, [level]: tally }));
        if (message.mistake) {
          fouls++;
          setMistake(first => first ?? message.mistake);
        }
      } else {
        series.current = null;
        setIsUnreachable(message.type === 'unreachable');
        const isGoingOn = message.type === 'done' && fouls < MOST_FOULS;
        if (isGoingOn && index + 1 < LEVELS.length) play(index + 1);
        else setRunning(null);
      }
    });
  };

  const start = () => {
    stop();
    setTallies({});
    setIsUnreachable(false);
    const isEmpty = own.code !== undefined && own.code.trim() === '';
    setMistake(isEmpty ? NOTHING_TO_RUN : null);
    if (!isEmpty) play(0);
  };

  // What was counted belongs to the game and the computer it was played with
  const { game, players } = table;
  const habits = JSON.stringify(own.character);
  useEffect(() => {
    stop();
    setTallies({});
    setMistake(null);
  }, [game, players, habits, own.code]);
  useEffect(() => setSnapshot(drawSample(table)), [table]);
  useEffect(() => () => series.current?.stop(), []);

  return { running, tallies, mistake, snapshot, isUnreachable, start, stop };
}
