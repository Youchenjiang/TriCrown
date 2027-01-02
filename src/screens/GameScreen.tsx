/**
 * GameScreen - Players, turn and board, sized to fit one phone screen
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration, View } from 'react-native';
import { t } from '../i18n';
import { Pace, areAllOut, darkChessTable, findUndoIndex, useGameStore } from '../store/gameStore';
import { ownScore, useScores } from '../store/scoreStore';
import { isComputer, isWatched as isWatchedBy, ownPlayer, playsHere } from '../store/seats';
import { Piece } from '../core/types';
import { landingTime } from '../components/BoardPiece';
import { SmallAgainButton } from '../components/AgainButton';
import { BoardView } from '../components/BoardView';
import { Countdown } from '../components/Countdown';
import { IconButton } from '../components/IconButton';
import { OutBanner } from '../components/OutBanner';
import { PlayerStrip } from '../components/PlayerStrip';
import { Replay } from '../components/Replay';
import { ResultDialog } from '../components/ResultDialog';
import { RestartDialog } from '../components/RestartDialog';
import { RoundBanner } from '../components/RoundBanner';
import { RulesDialog } from '../components/RulesDialog';
import { SidePiecesDialog } from '../components/SidePiecesDialog';
import { StatusLine } from '../components/StatusLine';
import { Toast } from '../components/Toast';
import { usePlayerNames } from '../components/usePlayerNames';
import { useRoom } from '../components/useRoom';
import { useStartScore } from '../components/useStartScore';
import { useOutNews, useWatch } from '../components/useWatch';
import {
  describeCheat,
  describeCount,
  describeOnlyChoice,
  describeEvent,
  describeLastAction,
  describeSelection,
  describeSuggestion,
  errorMessage,
  factionName,
  findPlayerByFaction,
  getPlayerFaction,
  isCountNear,
  listOthersActions,
} from '../ui/labels';
import { endingOf } from '../ui/endings';
import { PlaybackSpeedContext } from '../ui/playbackSpeed';
import { playSound } from '../ui/sounds';
import { gameStyles, useBoardArea } from '../ui/gameLayout';
import { DARK_CHESS } from '../games';
import { useLearned } from '../ui/useLearned';

/** Long enough to follow the last move before the computer answers */
const COMPUTER_PAUSE_MS: Record<Pace, number> = { slow: 1300, normal: 700, fast: 400 };
/** The winning pieces bounce before the end is acted out over the board */
const ENDING_DELAY_MS = 1100;

export const GameScreen: React.FC<{ onHome: () => void }> = ({ onHome }) => {
  useLearned(DARK_CHESS);
  const {
    sounds,
    vibrates,
    pace,
    playbackSpeed,
    introducedModeIds,
    gameId,
    match,
    seats,
    matchCheat,
    history,
    suggestion,
    error,
    isApart,
    isAsking,
  } = useGameStore();
  const { markIntroduced, rematch, playComputerTurn, undo, suggest, clearError } = useGameStore();
  const { area, onLayout } = useBoardArea();
  const [showRules, setShowRules] = useState(false);
  /** Side whose pieces are listed */
  const [shownSideId, setShownSideId] = useState<string | null>(null);
  const [askRestart, setAskRestart] = useState(false);
  const [selectedPiece, setSelectedPiece] = useState<Piece | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  /** A game that was over when this screen opened, whose end is no news */
  const oldGameId = useRef(match?.status === 'ended' ? gameId : null);
  /** Looking back at the finished game, instead of at its result */
  const [isReviewing, setIsReviewing] = useState(false);

  const tableId = useGameStore(darkChessTable);
  const scores = useScores();
  const tallies = isApart ? scores.room : ownScore(scores.own, tableId);
  const isScoreExpected = !isApart && scores.expected > 0;
  const playerNames = usePlayerNames(seats, isApart);

  const isEnded = match?.status === 'ended';
  const { startTallies, onTold } = useStartScore({
    gameId,
    isAtStart: !!match && !match.turnCount,
    isEnded,
    tallies,
    isExpected: isScoreExpected,
  });
  const isComputerTurn = !!match && !isEnded && isComputer(seats[match.currentPlayerIndex]);
  const isOthersTurn = !!match && !isEnded && !playsHere(seats[match.currentPlayerIndex]);
  const room = useRoom({ players: seats, isApart, isEnded, onHome });
  const { goHome, heldUp } = room;
  const isHeldUp = heldUp !== null;
  // Other phones go on without whoever is out here
  const isOutAt = (player: number) => {
    const factionId = match?.playerFactionMap[player];
    return !!factionId && !match?.activeFactions.includes(factionId);
  };
  const isOut = isApart
    ? seats.every((seat, player) => !playsHere(seat) || isOutAt(player))
    : areAllOut({ match, seats });
  /** Only the computers are left, and they play it to its end */
  const isLeftToComputers = isOut && !isApart;
  const isLookingOn = isWatchedBy(seats) || isLeftToComputers;
  const outNews = useOutNews(gameId, isLeftToComputers);
  const isOutNews = outNews.isNews && !isEnded;
  const speed = isLookingOn ? playbackSpeed : 1;
  const { isPaused, buttons } = useWatch({ gameId, isLookingOn, isEnded, onName: setNotice });

  /** The computers wait too, when one of them starts */
  const isIntroUp = !!match && !match.turnCount && !introducedModeIds.includes(match.mode.id);

  // Give each computer move time to be seen
  useEffect(() => {
    if (!isComputerTurn || isOutNews || isIntroUp || isHeldUp || isPaused) return;
    const timer = setTimeout(playComputerTurn, COMPUTER_PAUSE_MS[pace] / speed);
    return () => clearTimeout(timer);
  }, [
    match,
    isComputerTurn,
    isOutNews,
    isIntroUp,
    isHeldUp,
    isPaused,
    speed,
    pace,
    playComputerTurn,
  ]);

  // React to an action that was just played, not to one brought back by undo or continue
  const seenTurn = useRef(match?.turnCount ?? 0);
  useEffect(() => {
    const turn = match?.turnCount ?? 0;
    const isNew = turn === seenTurn.current + 1;
    seenTurn.current = turn;
    if (!match || !isNew) {
      setNotice(null);
      return;
    }

    // Say who got which side, or who is out
    const event = describeEvent(match, history[history.length - 1], seats, playerNames);
    if (event) setNotice(event);

    // A short buzz when a piece is taken; the end has its own
    if (vibrates && match.lastAction?.captured) Vibration.vibrate(25);
  }, [match, history, seats, playerNames, vibrates]);

  // Heard as the piece lands
  const heardTurn = useRef(match?.turnCount ?? 0);
  useEffect(() => {
    const turn = match?.turnCount ?? 0;
    const isNew = turn === heardTurn.current + 1;
    heardTurn.current = turn;
    if (!isNew || !sounds || !match?.lastAction) return;
    const { type } = match.lastAction;
    const timer = setTimeout(
      () => playSound(type),
      landingTime(match.lastAction, match.mode.gridDimensions.cols) / speed
    );
    return () => clearTimeout(timer);
    // Heard once, whatever the speed is changed to
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, sounds]);

  const dismissNotice = useCallback(() => setNotice(null), []);

  // Let the last move be seen before the result covers the board
  useEffect(() => {
    setIsReviewing(false);
    setShowResult(false);
    if (!isEnded) return;
    const timer = setTimeout(() => setShowResult(true), ENDING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isEnded, gameId]);

  if (!match) {
    return null;
  }

  /** Left out when there is nobody to play again with */
  const again = isApart ? room.again : rematch;
  const outTitle = ownPlayer(seats) === 0 ? t.play.youAreOut : t.play.allAreOut;
  const canUndo = !isEnded && findUndoIndex({ history, match, seats }) >= 0;
  // Nothing else blocks undo while the person is still in and has played
  const hasPlayed = history.some(state => !isComputer(seats[state.currentPlayerIndex]));
  const isUndoOffAfterFlip = !canUndo && !isEnded && hasPlayed;

  const sayNotOwn = () =>
    setNotice(
      match.playerFactionMap[match.currentPlayerIndex]
        ? t.darkChess.notYours
        : t.darkChess.flipFirst
    );

  const others =
    (match.turnCount ?? 0) > match.mode.playerCount
      ? listOthersActions(match, history, playerNames)
      : [];
  const selection = selectedPiece && describeSelection(match, selectedPiece);
  const hint = isEnded
    ? t.play.ended
    : heldUp
      ? heldUp
      : isOut && isApart
        ? outTitle
        : isLookingOn && match.lastAction
          ? describeLastAction(match, playerNames)
          : isOthersTurn
            ? isComputerTurn
              ? t.play.computerThinks
              : t.play.rivalThinks
            : suggestion
              ? describeSuggestion(match, suggestion)
              : (selection ?? (others.join(t.marks.gap) || (describeOnlyChoice(match) ?? '')));

  const turnName = playerNames[match.currentPlayerIndex];
  const turnFaction = getPlayerFaction(match, match.currentPlayerIndex);
  // In words too wherever there is room; two other players' actions fill the line
  const isWaiting = !isEnded && !isOut && !isOthersTurn && !isHeldUp && !suggestion && !selection;
  const hasRoomForTurn = isWaiting && others.length < 2;
  const spoken = [
    match.lastAction && !isLookingOn && describeLastAction(match, playerNames),
    !isEnded &&
      (turnFaction
        ? t.play.turnOf(turnName, factionName(turnFaction.color))
        : t.play.turn(turnName)),
    hint,
  ]
    .filter(Boolean)
    .join(t.marks.stop);

  if (isEnded && isReviewing) {
    return (
      <>
        <Replay
          game={{ match, history, seats, matchCheat }}
          firstStep={history.length}
          buttons={[{ icon: 'home', label: t.common.menu, onPress: goHome }]}
          again={again && { onPress: again, isWaiting: isApart && room.isWaiting }}
        />
        {room.dialog}
      </>
    );
  }

  return (
    <View style={gameStyles.screen}>
      <View style={gameStyles.header}>
        <IconButton icon="home" label={t.common.menu} onPress={goHome} onName={setNotice} />
        {isLeftToComputers && !isEnded && <SmallAgainButton onPress={rematch} />}
        {!isApart && (!isLeftToComputers || isEnded) && (
          <IconButton
            icon="restart"
            label={isEnded ? t.play.playAgain : t.play.restart}
            onPress={isEnded || !match.turnCount ? rematch : () => setAskRestart(true)}
            onName={setNotice}
          />
        )}
        {match.movesWithoutCapture !== null && !isEnded ? (
          <Countdown
            left={match.movesWithoutCapture}
            isNear={isCountNear(match)}
            isCounted={match.mode.ruleSet.mostCapturesWin}
            isShort={isLeftToComputers}
            onPress={() => setNotice(describeCount(match))}
          />
        ) : (
          <View style={gameStyles.spacer} />
        )}
        {buttons}
        {!isApart && !isLookingOn && (
          <>
            <IconButton
              icon="undo"
              label={t.play.undo}
              disabled={!canUndo}
              onPress={undo}
              onDisabledPress={
                isUndoOffAfterFlip ? () => setNotice(t.darkChess.noUndoAfterFlip) : undefined
              }
              onName={setNotice}
            />
            <IconButton
              icon="bulb"
              label={t.play.hint}
              disabled={isEnded || isComputerTurn}
              onPress={suggest}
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

      <PlayerStrip
        seats={seats}
        match={match}
        playerNames={playerNames}
        tallies={tallies}
        onShow={setShownSideId}
      />
      <StatusLine
        lead={
          isLeftToComputers && !isEnded
            ? outTitle
            : hasRoomForTurn
              ? t.play.turn(turnName)
              : undefined
        }
        text={hint}
        spoken={spoken}
      />

      <View testID="board-area" style={gameStyles.boardArea} onLayout={onLayout}>
        <PlaybackSpeedContext.Provider value={speed}>
          <BoardView
            // A fresh board per game: otherwise pieces would slide to their new places face up
            key={gameId}
            width={area.width}
            height={area.height}
            onSelect={setSelectedPiece}
            onNotOwn={sayNotOwn}
            isLookingOn={isLookingOn}
            locked={isOthersTurn || isHeldUp || isAsking}
          />
        </PlaybackSpeedContext.Provider>
      </View>

      {startTallies && !isIntroUp && (
        <RoundBanner
          key={gameId}
          names={playerNames}
          seats={seats}
          tallies={startTallies}
          onDone={onTold}
        />
      )}
      {notice && !error && !isOutNews && !isEnded && (
        <Toast message={notice} onDismiss={dismissNotice} />
      )}
      {error && <Toast message={errorMessage(error)} onDismiss={clearError} />}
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
        <RulesDialog
          mode={match.mode}
          note={
            matchCheat?.color
              ? t.players.is(playerNames[0], factionName(matchCheat.color))
              : undefined
          }
          closeLabel={t.play.startPlaying}
          onClose={() => markIntroduced(match.mode.id)}
        />
      )}
      {room.dialog}
      {askRestart && (
        <RestartDialog
          onConfirm={() => {
            setAskRestart(false);
            rematch();
          }}
          onCancel={() => setAskRestart(false)}
        />
      )}
      {shownSideId && (
        <SidePiecesDialog
          match={match}
          factionId={shownSideId}
          onClose={() => setShownSideId(null)}
        />
      )}
      {showRules && (
        <RulesDialog
          mode={match.mode}
          note={matchCheat ? t.darkChess.cheating(describeCheat(matchCheat, seats)) : undefined}
          onClose={() => setShowRules(false)}
        />
      )}
      {isEnded && showResult && (
        <ResultDialog
          match={match}
          ending={endingOf(
            seats,
            playerNames,
            match.winner === null ? null : findPlayerByFaction(match, match.winner),
            seats.map((_, player) => getPlayerFaction(match, player)?.color)
          )}
          playsScene={oldGameId.current !== gameId}
          seats={seats}
          playerNames={playerNames}
          tallies={tallies}
          isCheat={matchCheat !== null}
          onRematch={again}
          isWaiting={isApart && room.isWaiting}
          onHome={goHome}
          onViewBoard={() => setIsReviewing(true)}
        />
      )}
    </View>
  );
};
