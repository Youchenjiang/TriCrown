/**
 * Board - A position on the real board, to look at only
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BoardView } from '../../components/BoardView';
import type { Match } from '../../core/types';
import { findGame } from '../../games';
import { Play, findRecent } from '../../store/play';

const TALLEST = 460;
const ignore = () => {};
/** Out of reach of the keyboard and of screen readers: nothing on it can be played */
const LOOK_ONLY = { inert: true };

interface BoardProps {
  /**
   * Measured by whoever shows one board after the other: a board that had to measure for itself
   * would have no height at first, and everything below and the scroll bar would jump
   */
  width: number;
  play: Play;
  /** The same of dark chess, which draws from its own kind of position */
  matches: Match[] | null;
  /** Whose side is the near one */
  viewer: number;
}

export const Board: React.FC<BoardProps> = ({ width, play, matches, viewer }) => {
  const height = Math.min(TALLEST, Math.round(width * 1.2));
  const game = findGame(play.gameId);
  const area = { width, height };
  return (
    <View style={[styles.space, { height }]}>
      {width > 0 && (
        <div {...LOOK_ONLY} aria-hidden style={CENTRED}>
          {game ? (
            <game.Board
              {...area}
              state={play.state}
              player={null}
              viewer={viewer}
              recent={findRecent(game, play, true)}
              suggestion={null}
              onAction={ignore}
              onHint={ignore}
            />
          ) : (
            <BoardView
              {...area}
              isLookingOn
              replay={{
                match: matches![matches!.length - 1],
                history: matches!.slice(0, -1),
                seats: play.seats,
                matchCheat: null,
              }}
            />
          )}
        </div>
      )}
    </View>
  );
};

const CENTRED: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  pointerEvents: 'none',
};
const styles = StyleSheet.create({ space: { justifyContent: 'center', alignItems: 'center' } });
