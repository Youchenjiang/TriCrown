/**
 * Replay - Look back at a decided game of dark chess
 */

import React, { useState } from 'react';
import { t } from '../i18n';
import type { Action } from '../core/types';
import type { ReplayGame } from '../store/pastGames';
import { adviseDarkChess } from '../store/gameStore';
import { playsHere } from '../store/seats';
import { describeLastAction, describeSuggestion, getPlayerNames } from '../ui/labels';
import { DARK_CHESS } from '../games';
import { useLearned } from '../ui/useLearned';
import { BoardView } from './BoardView';
import { Playback, PlaybackProps } from './Playback';
import { PlayerStrip } from './PlayerStrip';
import { SidePiecesDialog } from './SidePiecesDialog';
import { StatusLine } from './StatusLine';

export const Replay: React.FC<PlaybackProps & { game: ReplayGame }> = ({ game, ...playback }) => {
  const { match, history, seats } = game;
  const [shownSideId, setShownSideId] = useState<string | null>(null);
  const playerNames = getPlayerNames(seats);
  const last = history.length;
  const isMasterThere = useLearned(DARK_CHESS);
  /** What the master would have done in the place of somebody at this phone, after so many steps */
  const [advice, setAdvice] = useState<{ step: number; action: Action } | null>(null);

  return (
    <Playback
      {...playback}
      last={last}
      ask={{
        isPossible: step =>
          isMasterThere && step < last && playsHere(seats[history[step].currentPlayerIndex]),
        onPress: step => setAdvice({ step, action: adviseDarkChess(game, step) }),
      }}
      renderTop={step => {
        const shown = history[step] ?? match;
        return (
          <>
            <PlayerStrip
              seats={seats}
              match={shown}
              playerNames={playerNames}
              onShow={setShownSideId}
            />
            <StatusLine
              lead={t.replay.step(step, last)}
              text={
                advice?.step === step
                  ? t.replay.masterWould(describeSuggestion(shown, advice.action))
                  : describeLastAction(shown, playerNames)
              }
            />
            {shownSideId && (
              <SidePiecesDialog
                match={shown}
                factionId={shownSideId}
                onClose={() => setShownSideId(null)}
              />
            )}
          </>
        );
      }}
      renderBoard={(step, area) => (
        <BoardView
          {...area}
          advice={advice?.step === step ? advice.action : null}
          replay={{ ...game, match: history[step] ?? match, history: history.slice(0, step) }}
        />
      )}
    />
  );
};
