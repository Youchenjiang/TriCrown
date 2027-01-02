/**
 * PlayScreen - The board of any game that plugs in, with its players, turns and buttons
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Vibration, View } from 'react-native';
import { t } from '../i18n';
import type { AnyGame } from '../games';
import { SmallAgainButton } from '../components/AgainButton';
import { GameRulesDialog } from '../components/GameRulesDialog';
import { IconButton } from '../components/IconButton';
import { OutBanner } from '../components/OutBanner';
import { PassPhone } from '../components/PassPhone';
import { PlayDetail, cardsOf } from '../components/PlayDetail';
import { PlayReplay } from '../components/PlayReplay';
import { PlayResultDialog } from '../components/PlayResultDialog';
import { PlayerCards } from '../components/PlayerCards';
import { RestartDialog } from '../components/RestartDialog';
import { StatusLine } from '../components/StatusLine';
import { Toast } from '../components/Toast';
import { RoundBanner } from '../components/RoundBanner';
import { usePlayerNames } from '../components/usePlayerNames';
import { useRoom } from '../components/useRoom';
import { useStartScore } from '../components/useStartScore';
import { useOutNews, useWatch } from '../components/useWatch';
import { currentPlay, useBoardGames } from '../store/boardGames';
import { Pace, useGameStore } from '../store/gameStore';
import {
  Play,
  areAllOut,
  findComputerToAct,
  findPersonToAct,
  findRecent,
  findUndoStep,
  peopleIn,
  tableOf,
} from '../store/play';
import { ownScore, useScores } from '../store/scoreStore';
import { isWatched as isWatchedBy, playsHere } from '../store/seats';
import { gameStyles, sidewaysStyles, useBoardArea, useIsLow, useIsVeryLow } from '../ui/gameLayout';
import { factionName } from '../ui/labels';
import { endingOf } from '../ui/endings';
import { PlaybackSpeedContext } from '../ui/playbackSpeed';
import { playSound } from '../ui/sounds';
import { useLearned } from '../ui/useLearned';

/** Long enough to follow the last move before a computer answers */
const COMPUTER_PAUSE_MS: Record<Pace, number> = { slow: 1300, normal: 700, fast: 400 };
/** The part of that between two actions of one player, such as a throw and the moves after it */
const SAME_PLAYER_PART = 0.6;
/** When the piece of a move has landed, and how long the last position is seen */
const LANDING_MS = 200;
const ENDING_DELAY_MS = 1100;
/** People who pass the phone see what their own move did before the board is covered */
const COVER_DELAY_MS = 1200;

interface PlayScreenProps {
  game: AnyGame;
  onHome: () => void;
}

export const PlayScreen: React.FC<PlayScreenProps> = ({ game, onHome }) => {
  const play = useBoardGames(state => currentPlay(state, game.id));
  useLearned(game.id);
  return play ? <Table key={play.id} game={game} play={play} onHome={onHome} /> : null;
};

/**
 * Whether the board is still showing the last action, for games where that takes a while, with
 * the sounds that belong to it
 */
function useShowing(game: AnyGame, { seats, steps }: Play, speed: number): boolean {
  const { sounds, vibrates } = useGameStore();
  const [shownSteps, setShownSteps] = useState(steps.length);
  /** How much of the latest action was shown, as it would be at the usual speed */
  const run = useRef({ steps, isNew: false, ms: 0 });
  const showing = useMemo(() => {
    const step = steps[steps.length - 1];
    if (!game.showingOf || !step || step.action === null) return null;
    return game.showingOf(step.before, step.player, step.action, playsHere(seats[step.player]));
    // Only a new step is news
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps]);
  useEffect(() => {
    if (run.current.steps !== steps) {
      const isNew = steps.length === run.current.steps.length + 1;
      run.current = { steps, isNew, ms: 0 };
    }
    const { isNew, ms: shownMs } = run.current;
    if (!showing || !isNew) {
      setShownSteps(steps.length);
      return;
    }
    const begin = Date.now();
    const later = (at: number, then: () => void) =>
      setTimeout(then, Math.max(0, at - shownMs) / speed);
    const timers = showing.sounds
      .filter(({ at }) => at >= shownMs)
      .map(({ at, sound }) =>
        later(at, () => {
          if (sounds) playSound(sound);
          if (vibrates && sound === 'capture') Vibration.vibrate(25);
        })
      );
    timers.push(later(showing.ms, () => setShownSteps(steps.length)));
    return () => {
      timers.forEach(clearTimeout);
      run.current.ms += (Date.now() - begin) * speed;
    };
    // Only a new step is news
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps, speed]);
  // What takes no time must not blink: the words around the board would be gone for a moment
  return showing !== null && showing.ms > 0 && steps.length > shownSteps;
}

/** One game from its start to its end; a new game gets a new table */
const Table: React.FC<PlayScreenProps & { play: Play }> = ({ game, play, onHome }) => {
  const { id: gameId, engine } = game;
  const [notice, setNotice] = useState<string | null>(null);
  const { suggestion, act, rematch, playComputerTurn, undo, suggest, apart } = useBoardGames();
  const { sounds, vibrates, pace, playbackSpeed, introducedModeIds, markIntroduced } =
    useGameStore();
  const isApart = apart?.play.id === play.id;
  const isWatched = isWatchedBy(play.seats);
  const lastStep = play.steps[play.steps.length - 1];
  // The action that knocks the last person out is still seen at the usual speed
  const wasOut = !isApart && !!lastStep && areAllOut(game, { ...play, state: lastStep.before });
  const speed = isWatched || wasOut ? playbackSpeed : 1;
  const isShowing = useShowing(game, play, speed);
  // Everything around the board waits until the board has shown what happened
  const shown = isShowing
    ? { ...play, state: lastStep.before, steps: play.steps.slice(0, -1) }
    : play;
  const { seats, state, steps, characters } = shown;
  const isLow = useIsLow();
  const isVeryLow = useIsVeryLow();
  const isSideways = isLow && !!game.turns;
  const { area, isMeasured, onLayout } = useBoardArea(isSideways);
  const [showRules, setShowRules] = useState(false);
  const [shownPlayer, setShownPlayer] = useState<number | null>(null);
  const [askRestart, setAskRestart] = useState(false);
  const [boardHint, setBoardHint] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  /** Over when this table opened, so its end is no news */
  const [wasOver] = useState(() => engine.result(play.state) !== null);
  /** Looking back at the finished game, instead of at its result */
  const [isReviewing, setIsReviewing] = useState(false);

  const result = engine.result(state);
  const isEnded = result !== null;
  const people = peopleIn(seats);
  const names = usePlayerNames(seats, isApart);
  const person = findPersonToAct(game, shown);
  const computer = findComputerToAct(game, shown);
  const isComputerTurn = computer !== null;
  const goesOn = isComputerTurn && steps[steps.length - 1]?.player === computer;
  const scores = useScores();
  const tallies = isApart ? scores.room : ownScore(scores.own, tableOf(play));
  const isScoreExpected = !isApart && scores.expected > 0;
  // Who won is no news before the board has shown it
  const knownTallies = useRef(tallies);
  if (!isShowing) knownTallies.current = tallies;
  const { startTallies, onTold } = useStartScore({
    gameId: play.id,
    isAtStart: play.steps.length === 0,
    isEnded,
    tallies,
    isExpected: isScoreExpected,
  });
  const room = useRoom({ players: seats, isApart, isEnded, onHome });
  const { goHome, heldUp } = room;
  const isHeldUp = heldUp !== null;
  // Other phones go on without whoever is out here
  const isOut = isApart
    ? people.every(player => engine.isOut(state, player))
    : areAllOut(game, shown);
  /** Only the computers are left, and they play it to its end */
  const isLeftToComputers = isOut && !isApart;
  const isLookingOn = isWatched || isLeftToComputers;
  const outNews = useOutNews(play.id, isLeftToComputers);
  const isOutNews = outNews.isNews && !isEnded;
  const { isPaused, buttons: watchButtons } = useWatch({
    gameId: play.id,
    isLookingOn,
    isEnded,
    onName: setNotice,
  });
  const isIntroUp = steps.length === 0 && !introducedModeIds.includes(gameId);

  // With hidden things, only one of the people who share the phone looks at it at a time
  const isPassed = game.hasSecrets && people.length > 1;
  const [holder, setHolder] = useState<number | null>(isPassed ? null : people[0]);
  const isWaitingForPerson = isPassed && !isEnded && person !== null && person !== holder;
  const [isCovered, setIsCovered] = useState(isPassed);
  useEffect(() => {
    if (!isWaitingForPerson) {
      setIsCovered(false);
      return;
    }
    const timer = setTimeout(() => setIsCovered(true), holder === null ? 0 : COVER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isWaitingForPerson, holder]);

  const viewer = isPassed ? holder : (person ?? people[0] ?? null);

  // Give each computer move time to be seen
  useEffect(() => {
    if (!isComputerTurn || isShowing || isOutNews) return;
    if (isIntroUp || isCovered || isHeldUp || isPaused) return;
    const part = goesOn ? SAME_PLAYER_PART : 1;
    const pause = (COMPUTER_PAUSE_MS[pace] * part) / speed;
    const timer = setTimeout(() => playComputerTurn(gameId), pause);
    return () => clearTimeout(timer);
  }, [
    state,
    isComputerTurn,
    isShowing,
    isOutNews,
    isIntroUp,
    isCovered,
    isHeldUp,
    isPaused,
    speed,
    goesOn,
    pace,
    playComputerTurn,
    gameId,
  ]);

  // React to an action that was just played, not to one brought back by undo or continue
  const seenSteps = useRef(steps.length);
  useEffect(() => {
    const isNew = steps.length === seenSteps.current + 1;
    seenSteps.current = steps.length;
    setNotice(null);
    if (!isNew) return;

    const { player, action, before } = steps[steps.length - 1];
    // What others prepare in secret does not come to this phone
    const sound = action === null ? 'flip' : game.describeAction(before, player, action).sound;
    const gone = seats.flatMap((_, p) =>
      engine.isOut(state, p) && !engine.isOut(before, p) ? [t.players.isOut(names[p])] : []
    );
    if (gone.length > 0) setNotice(gone.join(t.marks.comma));

    if (vibrates && sound === 'capture' && !game.showingOf) Vibration.vibrate(25);
    // What takes its time was heard while it was shown
    if (!sounds || game.showingOf) return;
    const timer = setTimeout(() => playSound(sound), LANDING_MS / speed);
    return () => clearTimeout(timer);
    // Only a new position is news
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Let the last move be seen before the result covers the board
  useEffect(() => {
    if (!isEnded) return;
    const timer = setTimeout(() => setShowResult(true), ENDING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isEnded]);

  const dismissNotice = useCallback(() => setNotice(null), []);
  const again = () => rematch(gameId);
  /** Left out when there is nobody to play again with */
  const next = isApart ? room.again : again;

  if (isEnded && isReviewing) {
    return (
      <>
        <PlayReplay
          game={game}
          play={play}
          firstStep={steps.length}
          buttons={[{ icon: 'home', label: t.common.menu, onPress: goHome }]}
          again={next && { onPress: next, isWaiting: isApart && room.isWaiting }}
        />
        {room.dialog}
      </>
    );
  }

  // Everything lies open once it is over, and for whoever only watches
  const viewOf = (now: unknown) => (isEnded || isWatched ? now : engine.viewFor(now, viewer));
  const view = viewOf(state);
  const toAct = engine.playersToAct(state);
  // While everybody prepares, only the person who looks at the phone stands out
  const acting = toAct.length > 1 && person !== null ? [person] : toAct;
  const isAsking = isApart && apart.isAsking;
  const canAct =
    person !== null &&
    person === viewer &&
    !isShowing &&
    !isWaitingForPerson &&
    !isHeldUp &&
    !isAsking;
  const canUndo = !isApart && !isShowing && findUndoStep(game, play) >= 0;
  const hasPlayed = steps.some(({ player }) => people.includes(player));

  const recent = findRecent(game, shown, isLookingOn);
  const describe = (step: (typeof steps)[number]) =>
    game.describeAction(step.before, step.player, step.action).text;
  const others = recent
    .filter(({ player }) => player !== viewer)
    .map(step => t.players.did(names[step.player], describe(step)))
    .reverse();
  const othersText = others.join(t.marks.gap);
  const outTitle = people.length === 1 ? t.play.youAreOut : t.play.allAreOut;
  const own = canAct && boardHint;
  const hint = isEnded
    ? t.play.ended
    : heldUp
      ? heldUp
      : isOut && isApart
        ? outTitle
        : isShowing
          ? ''
          : isLookingOn
            ? othersText || t.play.computerThinks
            : !canAct
              ? // Boards also say what just changed, such as a side that was skipped
                (boardHint ??
                (isComputerTurn
                  ? t.play.computerThinks
                  : isApart && !isAsking
                    ? t.play.rivalThinks
                    : ''))
              : suggestion
                ? game.describeAction(view, person, suggestion).text
                : own || othersText;
  const turn = person !== null ? names[person] : null;
  // In words too wherever there is room; two other players' actions fill the line
  const hasRoomForTurn = canAct && !suggestion && !own && others.length < 2;
  const color = person !== null ? game.describePlayer(view, person).color : null;
  const spoken = [
    othersText,
    turn && (color ? t.play.turnOf(turn, factionName(color)) : t.play.turn(turn)),
    hint === othersText ? null : hint,
  ]
    .filter(Boolean)
    .join(t.marks.stop);

  return (
    <View style={[gameStyles.screen, isSideways && sidewaysStyles.screen]}>
      <View style={[gameStyles.header, isSideways && sidewaysStyles.header]}>
        <IconButton icon="home" label={t.common.menu} onPress={goHome} onName={setNotice} />
        {isLeftToComputers && !isEnded && !isSideways && <SmallAgainButton onPress={again} />}
        {!isApart && (!isLeftToComputers || isEnded) && (
          <IconButton
            icon="restart"
            label={isEnded ? t.play.playAgain : t.play.restart}
            onPress={isEnded || steps.length === 0 ? again : () => setAskRestart(true)}
            onName={setNotice}
          />
        )}
        <View style={gameStyles.spacer} />
        {watchButtons}
        {!isApart && !isLookingOn && (
          <>
            <IconButton
              icon="undo"
              label={t.play.undo}
              disabled={!canUndo}
              onPress={() => undo(gameId)}
              onDisabledPress={
                !canUndo && !isShowing && !isEnded && hasPlayed
                  ? () => setNotice(t.play.noUndoAfterResult)
                  : undefined
              }
              onName={setNotice}
            />
            <IconButton
              icon="bulb"
              label={t.play.hint}
              disabled={!canAct}
              onPress={() => suggest(gameId)}
              onName={setNotice}
            />
          </>
        )}
        <IconButton
          icon="help"
          label={t.common.howToPlay}
          onPress={() => setShowRules(true)}
          onName={setNotice}
        />
      </View>

      {isCovered && person !== null ? (
        <PassPhone
          name={names[person]}
          color={game.describePlayer(engine.viewFor(state, null), person).color}
          onTake={() => setHolder(person)}
        />
      ) : (
        <>
          <View
            style={[
              gameStyles.side,
              isSideways && sidewaysStyles.side,
              isSideways && isVeryLow && sidewaysStyles.lowSide,
            ]}
          >
            <PlayerCards
              isColumn={isSideways}
              seats={seats}
              players={cardsOf(game, view, names, seats, acting, setShownPlayer, characters).map(
                (card, player) => ({
                  ...card,
                  tally: knownTallies.current?.[player],
                })
              )}
            />
            <StatusLine
              lead={
                isLeftToComputers && !isEnded
                  ? outTitle
                  : hasRoomForTurn
                    ? t.play.turn(turn!)
                    : undefined
              }
              text={hint}
              spoken={spoken}
              isInColumn={isSideways}
            />
            {isLeftToComputers && !isEnded && isSideways && <SmallAgainButton onPress={again} />}
          </View>
          <View
            testID="board-area"
            style={[gameStyles.boardArea, !isMeasured && gameStyles.unseen]}
            onLayout={onLayout}
          >
            <PlaybackSpeedContext.Provider value={speed}>
              <game.Board
                {...area}
                isSideways={isSideways}
                state={isShowing ? viewOf(play.state) : view}
                player={canAct ? person : null}
                viewer={isPassed ? holder : (people[0] ?? 0)}
                recent={recent}
                suggestion={canAct ? suggestion : null}
                onAction={action => person !== null && act(gameId, person, action)}
                onHint={setBoardHint}
              />
            </PlaybackSpeedContext.Provider>
          </View>
        </>
      )}

      {startTallies && !isIntroUp && !isCovered && (
        <RoundBanner
          names={names}
          seats={seats}
          characters={characters}
          tallies={startTallies}
          onDone={onTold}
        />
      )}
      {notice && !isOutNews && !isEnded && <Toast message={notice} onDismiss={dismissNotice} />}
      {isOutNews && (
        <OutBanner
          title={outTitle}
          onDone={() => {
            setNotice(null); // Said already
            outNews.onTold();
          }}
        />
      )}
      {isIntroUp && (
        <GameRulesDialog
          game={game}
          playerCount={seats.length}
          variant={game.variantOf?.(state)}
          closeLabel={t.play.startPlaying}
          onClose={() => markIntroduced(gameId)}
        />
      )}
      {room.dialog}
      {askRestart && <RestartDialog onConfirm={again} onCancel={() => setAskRestart(false)} />}
      {shownPlayer !== null && (
        <PlayDetail
          game={game}
          state={view}
          player={shownPlayer}
          name={names[shownPlayer]}
          onClose={() => setShownPlayer(null)}
        />
      )}
      {showRules && (
        <GameRulesDialog
          game={game}
          playerCount={seats.length}
          variant={game.variantOf?.(state)}
          onClose={() => setShowRules(false)}
        />
      )}
      {showResult && result && (
        <PlayResultDialog
          game={game}
          state={state}
          ending={endingOf(
            seats,
            names,
            result.winner,
            seats.map((_, player) => game.describePlayer(state, player).color)
          )}
          playsScene={!wasOver}
          seats={seats}
          characters={characters}
          playerNames={names}
          tallies={tallies}
          onRematch={next}
          isWaiting={isApart && room.isWaiting}
          onHome={goHome}
          onViewBoard={() => setIsReviewing(true)}
        />
      )}
    </View>
  );
};
