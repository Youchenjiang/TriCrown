/// <reference lib="dom" />
/**
 * GameViewer - Any one of the games, move by move, also while it is still being played
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import type { DarkState } from '../../bots/games/darkChess';
import { seatOf } from '../../bots/series';
import { IconButton } from '../../components/IconButton';
import { PlayDetail, cardsOf } from '../../components/PlayDetail';
import { PlayerCards } from '../../components/PlayerCards';
import { PlayerStrip } from '../../components/PlayerStrip';
import { SidePiecesDialog } from '../../components/SidePiecesDialog';
import { SpeedButton } from '../../components/SpeedButton';
import { StatusLine } from '../../components/StatusLine';
import { GAME_MODES } from '../../core/GameModes';
import type { Match } from '../../core/types';
import { findGame } from '../../games';
import { useGameStore } from '../../store/gameStore';
import type { Sitter } from '../../store/ownComputer';
import type { Play } from '../../store/play';
import { describeLastAction } from '../../ui/labels';
import { PlaybackSpeedContext } from '../../ui/playbackSpeed';
import { COLORS } from '../../ui/theme';
import { Board } from './Board';
import type { Course } from './course';
import { nameSitters, toPlayers } from './sitters';

/** As when looking back at a game */
const STEP_MS = 800;
/** The last position is seen for a while before the next game */
const END_MS = 1800;
/** How often to look whether a game that is still being played went on */
const LOOK_MS = 200;
/** Enough of what came before to mark the latest moves */
const EARLIER = 4;

const toMatch = (gameId: string, state: unknown): Match => ({
  ...(state as DarkState),
  mode: Object.values(GAME_MODES).find(({ id }) => id === gameId)!,
});

/** A position with the moves right before it, in the words of the screens for playing */
export function showCourse(course: Course, step: number, sitters: Sitter[]) {
  const { game, moves } = course;
  const seats = toPlayers(course.inOrder(sitters));
  const isDark = !findGame(game.id);
  const from = Math.max(0, step - EARLIER);
  const play: Play = {
    id: course.number,
    gameId: game.id,
    seats,
    state: course.at(step),
    steps: moves.slice(from, step).map((move, i) => ({ ...move, before: course.at(from + i) })),
  };
  const matches = isDark
    ? [...play.steps.map(({ before }) => before), play.state].map(state => toMatch(game.id, state))
    : null;
  return { play, matches, viewer: seatOf(course.number, course.players) };
}

interface GameViewerProps {
  /** For the board */
  width: number;
  course: Course;
  sitters: Sitter[];
  /** The last position has been seen, and nobody stopped it before */
  onEnd: () => void;
}

export const GameViewer: React.FC<GameViewerProps> = ({ width, course, sitters, onEnd }) => {
  const speed = useGameStore(state => state.playbackSpeed);
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [looked, setLooked] = useState(0);
  /** Whose card was pressed: a side in dark chess, a player in the others */
  const [detail, setDetail] = useState<string | number | null>(null);
  const { moves, outcome } = course;
  const last = moves.length;
  const isOver = outcome !== 'playing';
  const { play, matches, viewer } = showCourse(course, step, sitters);
  const game = findGame(play.gameId);
  const names = course.inOrder(nameSitters(sitters));
  const latest = play.steps[play.steps.length - 1];

  useEffect(() => {
    if (step < last && isPlaying) {
      const showing =
        latest && game?.showingOf?.(latest.before, latest.player, latest.action, false);
      const timer = setTimeout(() => setStep(step + 1), (STEP_MS + (showing?.ms ?? 0)) / speed);
      return () => clearTimeout(timer);
    }
    if (!isOver) {
      const timer = setTimeout(() => setLooked(looked + 1), LOOK_MS);
      return () => clearTimeout(timer);
    }
    if (!isPlaying) return;
    const timer = setTimeout(onEnd, END_MS / speed);
    return () => clearTimeout(timer);
    // How long a move takes to show never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, last, isPlaying, isOver, looked, speed]);
  useEffect(() => () => course.forget(), [course]);

  const isAtEnd = step >= last;
  const ending =
    typeof outcome === 'number'
      ? t.ownComputer.wonBecause(nameSitters(sitters)[outcome], course.reason)
      : outcome === 'draw'
        ? t.ownComputer.drawBecause(course.reason)
        : outcome === 'foul'
          ? t.ownComputer.programFailed
          : t.ownComputer.stopped;
  const said =
    isAtEnd && isOver
      ? ending
      : matches
        ? describeLastAction(matches[matches.length - 1], names)
        : latest && game
          ? t.players.did(
              names[latest.player],
              game.describeAction(latest.before, latest.player, latest.action).text
            )
          : t.play.opening;
  const dark = matches?.[matches.length - 1];

  return (
    <View style={styles.viewer}>
      {dark ? (
        <PlayerStrip match={dark} playerNames={names} seats={play.seats} onShow={setDetail} />
      ) : (
        <PlayerCards
          seats={play.seats}
          players={cardsOf(
            game!,
            play.state,
            names,
            // One's own computers have habits instead
            [],
            game!.engine.playersToAct(play.state),
            setDetail
          )}
        />
      )}
      <StatusLine lead={t.replay.step(step, last)} text={said} />
      <PlaybackSpeedContext.Provider value={speed}>
        <Board width={width} play={play} matches={matches} viewer={viewer} />
      </PlaybackSpeedContext.Provider>
      <View style={styles.controls}>
        <IconButton
          icon={isPlaying && !(isAtEnd && isOver) ? 'pause' : 'play'}
          label={isPlaying && !(isAtEnd && isOver) ? t.common.pause : t.common.play}
          onPress={() => {
            const isAgain = isAtEnd && isOver;
            if (isAgain) setStep(0);
            setIsPlaying(isAgain || !isPlaying);
          }}
        />
        <input
          type="range"
          aria-label={t.ownComputer.whichStep}
          min={0}
          max={last}
          value={step}
          onChange={event => {
            setIsPlaying(false);
            setStep(Number(event.target.value));
          }}
          style={SLIDER}
        />
        <SpeedButton />
      </View>
      {dark && typeof detail === 'string' && (
        <SidePiecesDialog match={dark} factionId={detail} onClose={() => setDetail(null)} />
      )}
      {game && typeof detail === 'number' && (
        <PlayDetail
          game={game}
          state={play.state}
          player={detail}
          name={names[detail]}
          onClose={() => setDetail(null)}
        />
      )}
    </View>
  );
};

const SLIDER = {
  flex: 1,
  minWidth: 0,
  height: 44,
  margin: 0,
  accentColor: COLORS.accent,
  cursor: 'pointer',
};

const styles = StyleSheet.create({
  viewer: { gap: 6 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
