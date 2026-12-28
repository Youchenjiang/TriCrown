/**
 * MatchBoard - One of the many games on the real board, a glimpse every now and then
 */

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { DarkState } from '../../bots/games/darkChess';
import type { Snapshot } from '../../bots/sandbox/messages';
import { BoardView } from '../../components/BoardView';
import { GAME_MODES } from '../../core/GameModes';
import { findGame } from '../../games';
import type { Player } from '../../store/seats';

const TALLEST = 460;
const ignore = () => {};
/** Out of reach of the keyboard and of screen readers: nothing on it can be played */
const LOOK_ONLY = { inert: '' };

const Shown: React.FC<{ snapshot: Snapshot; width: number; height: number }> = ({
  snapshot: { gameId, players, seat, view, last },
  ...area
}) => {
  const game = findGame(gameId);
  if (game) {
    return (
      <game.Board
        {...area}
        state={view}
        player={null}
        viewer={seat}
        recent={last ? [last] : []}
        suggestion={null}
        onAction={ignore}
        onHint={ignore}
      />
    );
  }
  const mode = Object.values(GAME_MODES).find(({ id }) => id === gameId)!;
  const seats = Array.from({ length: players }, (): Player => 'normal');
  const match = { ...(view as DarkState), mode };
  return <BoardView {...area} locked replay={{ match, history: [], seats, matchCheat: null }} />;
};

export const MatchBoard: React.FC<{ snapshot: Snapshot | null }> = ({ snapshot }) => {
  const [width, setWidth] = useState(0);
  const height = Math.min(TALLEST, Math.round(width * 1.2));
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)}
      style={[styles.space, { height }]}
    >
      {snapshot && width > 0 && (
        <div {...LOOK_ONLY} aria-hidden style={CENTRED}>
          <Shown
            key={`${snapshot.gameId} ${snapshot.players} ${snapshot.gameNumber}`}
            snapshot={snapshot}
            width={width}
            height={height}
          />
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
