/**
 * PlayReplay - Look back at a decided game that plugs in. Nothing is hidden any more.
 */

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import type { AnyGame } from '../games';
import { advise } from '../store/boardGames';
import { Play, findRecent, isPrepared } from '../store/play';
import { ownPlayer, playsHere } from '../store/seats';
import { getPlayerNames } from '../ui/labels';
import { useLearned } from '../ui/useLearned';
import { IconButton } from './IconButton';
import { PlayDetail, cardsOf } from './PlayDetail';
import { Playback, PlaybackProps } from './Playback';
import { PlayerCards } from './PlayerCards';
import { StatusLine } from './StatusLine';

const ignore = () => {};
/** Whoever asks waits for it, so it may take longer than in a game */
const ADVICE_MS = 900;

export const PlayReplay: React.FC<PlaybackProps & { game: AnyGame; play: Play }> = ({
  game,
  play,
  ...playback
}) => {
  /** Boards that turn are round, and leave a corner for the button */
  const hasCorner = !!game.turns;
  const isMasterThere = useLearned(game.id);
  const [shownPlayer, setShownPlayer] = useState<number | null>(null);
  /** What the master would have done in the place of somebody at this phone, after so many steps */
  const [advice, setAdvice] = useState<{ step: number; action: unknown } | null>(null);
  const names = getPlayerNames(play.seats);
  const last = play.steps.length;
  /** The game as it was after so many steps */
  const at = (step: number): Play =>
    step < last
      ? { ...play, state: play.steps[step].before, steps: play.steps.slice(0, step) }
      : play;

  const canAsk = (step: number) =>
    !!game.hasMaster &&
    isMasterThere &&
    step < last &&
    playsHere(play.seats[play.steps[step].player]) &&
    !isPrepared(game, play.steps, step);
  const ask = (step: number) => {
    const { player } = play.steps[step];
    setAdvice({ step, action: advise(game, at(step), player, ADVICE_MS) });
  };

  return (
    <Playback
      {...playback}
      last={last}
      turns={game.turns}
      ask={game.hasMaster && !hasCorner ? { isPossible: canAsk, onPress: ask } : undefined}
      msOf={step => {
        if (!game.showingOf || step === 0) return 0;
        const { before, player, action } = play.steps[step - 1];
        return game.showingOf(before, player, action, false).ms;
      }}
      renderTop={(step, isSideways) => {
        const { state, steps } = at(step);
        const played = steps[step - 1];
        const note =
          played && game.describeAction(played.before, played.player, played.action).text;
        const isAdvised = advice?.step === step;
        const advised =
          isAdvised && game.describeAction(state, play.steps[step].player, advice.action).text;
        return (
          <>
            <PlayerCards
              isColumn={isSideways}
              seats={play.seats}
              players={cardsOf(
                game,
                state,
                names,
                play.seats,
                game.engine.playersToAct(state),
                setShownPlayer,
                play.characters
              )}
            />
            <StatusLine
              lead={t.replay.step(step, last)}
              text={
                isAdvised
                  ? t.replay.masterWould(advised as string)
                  : played
                    ? t.players.did(names[played.player], note!)
                    : t.play.opening
              }
              isInColumn={isSideways}
            />
            {shownPlayer !== null && (
              <PlayDetail
                game={game}
                state={state}
                player={shownPlayer}
                name={names[shownPlayer]}
                onClose={() => setShownPlayer(null)}
              />
            )}
          </>
        );
      }}
      renderBoard={(step, area) => (
        <>
          <game.Board
            {...area}
            state={at(step).state}
            player={null}
            viewer={ownPlayer(play.seats) ?? 0}
            recent={findRecent(game, at(step))}
            suggestion={advice?.step === step ? advice.action : null}
            onAction={ignore}
            onHint={ignore}
          />
          {hasCorner && canAsk(step) && (
            <View style={styles.ask}>
              <IconButton icon="bulb" label={t.replay.askMaster} onPress={() => ask(step)} />
            </View>
          )}
        </>
      )}
    />
  );
};

const styles = StyleSheet.create({
  /** In the corner, where nothing stands on a round board */
  ask: { position: 'absolute', top: 0, right: 0 },
});
