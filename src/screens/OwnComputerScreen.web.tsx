/**
 * OwnComputerScreen - Make a computer of one's own, from a few habits or from a program, and see
 * how often it beats the ones in the game
 */

import React, { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button } from '../components/Button';
import { ChoiceRow } from '../components/ChoiceRow';
import { ICON_BUTTON_SIZE, IconButton } from '../components/IconButton';
import { useOwnComputer } from '../store/ownComputer';
import { COLORS, MAX_FONT_SCALE, WIDE_SCREEN } from '../ui/theme';
import { GamePicker } from '../web/ownComputer/GamePicker';
import { Habits } from '../web/ownComputer/Habits';
import { MatchBoard } from '../web/ownComputer/MatchBoard';
import { ProgramEditor } from '../web/ownComputer/ProgramEditor';
import { Select } from '../web/ownComputer/Select';
import { WinRates } from '../web/ownComputer/WinRates';
import { findTable } from '../web/ownComputer/tables';
import { GAMES_EACH, LEVEL_NAMES, useContest } from '../web/ownComputer/useContest';

const PLAYER_CHOICES = [
  { value: '3', label: '三人' },
  { value: '2', label: '兩人' },
];
const WAYS = [
  { value: 'habits', label: '調個性' },
  { value: 'program', label: '寫程式' },
];

export const OwnComputerScreen: React.FC<{ onHome: () => void }> | null = ({ onHome }) => {
  const { gameId, players, board, isProgram, code, characters } = useOwnComputer();
  const { change, isRestored, restore } = useOwnComputer();
  const isWide = useWindowDimensions().width >= WIDE_SCREEN;
  const table = useMemo(() => findTable(gameId, players, board), [gameId, players, board]);
  const { game } = table;
  const character = characters[game.id];
  const contest = useContest(table, isProgram ? { code } : { character: character ?? {} });

  useEffect(() => {
    restore();
  }, [restore]);
  if (!isRestored) return null;

  const { running, tallies, snapshot, mistake, isUnreachable, start, stop } = contest;
  const played = running ? (tallies[running]?.played ?? 0) : 0;

  return (
    <View style={[styles.screen, isWide && styles.wideScreen]}>
      <View style={styles.header}>
        <IconButton icon="previous" label="選單" onPress={onHome} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          accessibilityRole="header"
          style={styles.title}
        >
          自訂電腦
        </Text>
        <View style={styles.balance} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, isWide && styles.wideContent]}>
        <View style={[styles.part, isWide && styles.half]}>
          <GamePicker value={table.homeId} onChange={id => change({ gameId: id, board: null })} />
          <ChoiceRow
            label="人數"
            value={String(players)}
            choices={PLAYER_CHOICES}
            onChange={value => change({ players: value === '2' ? 2 : 3 })}
          />
          {table.boards && (
            <Select
              label="棋盤"
              value={table.board!}
              choices={table.boards}
              onChange={id => change({ board: id })}
            />
          )}
          <ChoiceRow
            label="做法"
            value={isProgram ? 'program' : 'habits'}
            choices={WAYS}
            onChange={way => change({ isProgram: way === 'program' })}
          />
          {isProgram ? (
            <ProgramEditor game={game} players={players} mistake={mistake} />
          ) : (
            <Habits gameId={game.id} />
          )}
        </View>
        <View style={[styles.part, isWide && styles.half]}>
          <Button
            kind="primary"
            label={
              running
                ? `停止（${LEVEL_NAMES[running]} ${played}／${GAMES_EACH}）`
                : `開打 ${GAMES_EACH} 局`
            }
            onPress={running ? stop : start}
          />
          {isUnreachable && (
            <Text accessibilityRole="alert" style={styles.problem}>
              沒開起來，請連上網路再試
            </Text>
          )}
          <WinRates tallies={tallies} players={players} />
          <MatchBoard snapshot={snapshot} />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  wideScreen: { maxWidth: 1080 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 6,
  },
  title: { flex: 1, fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: COLORS.text },
  /** As wide as the button on the other side */
  balance: { width: ICON_BUTTON_SIZE },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 32, gap: 18 },
  wideContent: { flexDirection: 'row', gap: 32 },
  part: { gap: 14 },
  half: { flex: 1, minWidth: 0 },
  problem: { fontSize: 16, textAlign: 'center', color: COLORS.warning },
});
