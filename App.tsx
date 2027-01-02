import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  SafeAreaView,
  StatusBar as NativeStatusBar,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { findGame } from './src/games';
import { useBoardGames } from './src/store/boardGames';
import { useGameStore } from './src/store/gameStore';
import { useLanguage } from './src/store/language';
import { useOnlineStore } from './src/store/onlineStore';
import { useScores } from './src/store/scoreStore';
import { playersAt } from './src/store/seats';
import { FreeToTurn } from './src/components/FreeToTurn';
import { InvitationDialog } from './src/components/InvitationDialog';
import { Replay } from './src/components/Replay';
import { PlayReplay } from './src/components/PlayReplay';
import type { ReplayGame } from './src/store/pastGames';
import { Play, seatsAtTable } from './src/store/play';
import { GameScreen } from './src/screens/GameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { JoinScreen } from './src/screens/JoinScreen';
import { OwnComputerScreen } from './src/screens/OwnComputerScreen';
import { PastGamesScreen } from './src/screens/PastGamesScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import { PlayTableScreen } from './src/screens/PlayTableScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TableScreen } from './src/screens/TableScreen';
import { WaitingScreen } from './src/screens/WaitingScreen';
import { prepareSounds } from './src/ui/sounds';
import { t } from './src/i18n';
import { SideMarksContext } from './src/ui/sideMarks';
import { DARK_CHESS } from './src/ui/games';
import { useIsLow } from './src/ui/gameLayout';
import { useInvitation } from './src/ui/useInvitation';
import { COLORS } from './src/ui/theme';

type Screen =
  | 'home'
  | 'table'
  | 'waiting'
  | 'join'
  | 'game'
  | 'past-games'
  | 'replay'
  | 'settings'
  | 'own-computer';

/** Where the way back leads, unless it is home */
const BACK: Partial<Record<Screen, Screen>> = { replay: 'past-games', waiting: 'table' };

/**
 * Android may take the screen away and draw it anew while the app goes on. A room that is still
 * open then stays in sight, instead of being kept where nobody knows of it.
 */
function findFirstScreen(): Screen {
  const { stage, isHost } = useOnlineStore.getState();
  if (stage !== 'waiting' && stage !== 'opening' && stage !== 'joining') return 'home';
  return isHost ? 'waiting' : 'join';
}

export default function App() {
  const restore = useGameStore(state => state.restore);
  const marksSides = useGameStore(state => state.marksSides);
  const [isReady, setIsReady] = useState(false);
  const restoreGames = useBoardGames(state => state.restore);
  const restoreScore = useScores(state => state.restore);
  const restoreLanguage = useLanguage(state => state.restore);
  const language = useLanguage(state => state.language);
  const setLastGame = useBoardGames(state => state.setLastGame);
  const [screen, setScreen] = useState<Screen>(findFirstScreen);
  /** Game on the table or the board */
  const [gameId, setGameId] = useState(() => useOnlineStore.getState().gameId ?? DARK_CHESS);
  /** Undefined for dark chess, which has screens of its own */
  const game = findGame(gameId);
  /** Past game being played back */
  const [replayed, setReplayed] = useState<ReplayGame | Play | null>(null);
  /** Where a game was begun, and where it leads back to */
  const [origin, setOrigin] = useState<'home' | 'own-computer'>('home');
  const goHome = () => setScreen('home');
  const latestScreen = useRef(screen);
  latestScreen.current = screen;
  const leaveGame = () => setScreen(origin);

  useEffect(() => {
    // Wait, so the menu does not jump when the saved game turns up
    Promise.all([restore(), restoreGames(), restoreScore(), restoreLanguage()]).finally(() =>
      setIsReady(true)
    );
    prepareSounds();
  }, [restore, restoreGames, restoreScore, restoreLanguage]);

  const play = (id: string) => {
    setOrigin('home');
    setGameId(id);
    setLastGame(id);
    setScreen('game');
  };
  const openReplay = (past: ReplayGame | Play) => {
    setReplayed(past);
    setScreen('replay');
  };
  const replay = {
    firstStep: 0,
    autoPlays: true,
    buttons: [
      { icon: 'close' as const, label: t.common.close, onPress: () => setScreen('past-games') },
    ],
  };
  const replayedGame = replayed && 'gameId' in replayed ? findGame(replayed.gameId) : undefined;

  /** Whether what is shown may be turned; the rest of the app stays upright */
  const turns = !!(screen === 'game' ? game : screen === 'replay' ? replayedGame : undefined)
    ?.turns;
  const isLow = useIsLow();
  const isSideways = turns && isLow;

  // Everybody is there: from the room to the board
  const isPlayingOnline = useOnlineStore(state => state.stage === 'playing');
  const onlineGameId = useOnlineStore(state => state.gameId);
  useEffect(() => {
    if (!isPlayingOnline || onlineGameId === null) return;
    setGameId(onlineGameId);
    setLastGame(onlineGameId);
    setOrigin(latestScreen.current === 'own-computer' ? 'own-computer' : 'home');
    setScreen('game');
  }, [isPlayingOnline, onlineGameId, setLastGame]);
  // A program that cannot go on ends its game, and what went wrong stands where it is written
  useEffect(() => {
    if (!isPlayingOnline && latestScreen.current === 'game' && origin === 'own-computer') {
      setScreen(origin);
    }
  }, [isPlayingOnline, origin]);
  const openRoom = () => {
    const others = game
      ? seatsAtTable(game, useBoardGames.getState().others[game.id])
      : useGameStore.getState().others;
    useOnlineStore.getState().open(gameId, playersAt(others));
    setScreen('waiting');
  };
  const leaveRoom = (to: Screen) => {
    useOnlineStore.getState().leave();
    setScreen(to);
  };

  /** The room of a QR code: asked about first, then gone into */
  const [invitation, closeInvitation] = useInvitation();
  const [accepted, setAccepted] = useState<string[]>();
  const acceptInvitation = (addresses: string[]) => {
    closeInvitation();
    setAccepted(addresses);
    leaveRoom('join');
    useOnlineStore.getState().join(addresses);
  };

  // Android back button: go back one screen first, then leave the app
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false;
      if (screen === 'waiting' || screen === 'join') useOnlineStore.getState().leave();
      setScreen(BACK[screen] ?? 'home');
      return true;
    });
    return () => subscription.remove();
  }, [screen]);

  return (
    <SideMarksContext.Provider value={marksSides}>
      {/* In another language everything is drawn anew */}
      <SafeAreaView key={language} style={[styles.container, isSideways && styles.whole]}>
        <StatusBar style="dark" />
        {turns && <FreeToTurn isSideways={isSideways} />}
        {!isReady ? null : screen === 'game' ? (
          game ? (
            <PlayScreen game={game} onHome={leaveGame} />
          ) : (
            <GameScreen onHome={leaveGame} />
          )
        ) : screen === 'table' ? (
          game ? (
            <PlayTableScreen
              game={game}
              onHome={goHome}
              onPlay={() => play(gameId)}
              onWait={openRoom}
            />
          ) : (
            <TableScreen onHome={goHome} onPlay={() => play(gameId)} onWait={openRoom} />
          )
        ) : screen === 'waiting' ? (
          <WaitingScreen onBack={() => leaveRoom('table')} onRetry={openRoom} />
        ) : screen === 'join' ? (
          <JoinScreen
            key={accepted?.join()}
            invitation={accepted}
            onBack={() => leaveRoom('home')}
          />
        ) : screen === 'past-games' ? (
          <PastGamesScreen onHome={goHome} onOpen={openReplay} onOpenPlay={openReplay} />
        ) : screen === 'replay' && replayed ? (
          'gameId' in replayed ? (
            replayedGame && <PlayReplay game={replayedGame} play={replayed} {...replay} />
          ) : (
            <Replay game={replayed} {...replay} />
          )
        ) : screen === 'settings' ? (
          <SettingsScreen onHome={goHome} />
        ) : screen === 'own-computer' && OwnComputerScreen ? (
          <OwnComputerScreen onHome={goHome} />
        ) : (
          <HomeScreen
            onContinue={play}
            onOpen={id => {
              setGameId(id);
              setScreen('table');
            }}
            onJoin={() => {
              setAccepted(undefined);
              setScreen('join');
            }}
            onPastGames={() => setScreen('past-games')}
            onSettings={() => setScreen('settings')}
            onOwnComputer={OwnComputerScreen ? () => setScreen('own-computer') : undefined}
          />
        )}
        {isReady && invitation && (
          <InvitationDialog
            invitation={invitation}
            onJoin={acceptInvitation}
            onClose={closeInvitation}
          />
        )}
      </SafeAreaView>
    </SideMarksContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    // SafeAreaView only covers iOS; Android draws the app under its status bar
    paddingTop: Platform.OS === 'android' ? NativeStatusBar.currentHeight : 0,
  },
  // The bars are hidden then
  whole: { paddingTop: 0 },
});
