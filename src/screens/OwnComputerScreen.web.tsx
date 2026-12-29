/**
 * OwnComputerScreen - Make computers of one's own, each from the habits of a level or from a
 * program, and play against them or see how they do against others
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button } from '../components/Button';
import { ChoiceRow } from '../components/ChoiceRow';
import { ICON_BUTTON_SIZE, IconButton } from '../components/IconButton';
import type { Level } from '../games/types';
import { Sitter, useOwnComputer } from '../store/ownComputer';
import { LEVELS } from '../store/seats';
import { LEVEL_NAMES } from '../ui/labels';
import { COLORS, MAX_FONT_SCALE, WIDE_SCREEN } from '../ui/theme';
import { Board } from '../web/ownComputer/Board';
import { GameCount } from '../web/ownComputer/GameCount';
import { GamePicker } from '../web/ownComputer/GamePicker';
import { GameStrip } from '../web/ownComputer/GameStrip';
import { GameViewer, showCourse } from '../web/ownComputer/GameViewer';
import { Habits } from '../web/ownComputer/Habits';
import { ProgramEditor } from '../web/ownComputer/ProgramEditor';
import { Seats } from '../web/ownComputer/Seats';
import { Select } from '../web/ownComputer/Select';
import { Swap } from '../web/ownComputer/Swap';
import { WinRates } from '../web/ownComputer/WinRates';
import { playAgainst } from '../web/ownComputer/opponent';
import { createSample } from '../web/ownComputer/sample';
import { findMissing, nameSitters, toPlaying } from '../web/ownComputer/sitters';
import { findTable } from '../web/ownComputer/tables';
import { useContest } from '../web/ownComputer/useContest';

const PLAYER_CHOICES = [
  { value: '3', label: '三人' },
  { value: '2', label: '兩人' },
];
const WHO = [
  { value: 'watch', label: '電腦對打' },
  { value: 'join', label: '我來下' },
];
const WAYS = [
  { value: 'habits', label: '調個性' },
  { value: 'program', label: '寫程式' },
];
const BRAINS = LEVELS.map((level): { value: Level; label: string } => ({
  value: level,
  label: LEVEL_NAMES[level],
}));

export const OwnComputerScreen: React.FC<{ onHome: () => void }> | null = ({ onHome }) => {
  const { gameId, players, board, joins, sitters: kept, games } = useOwnComputer();
  const { owns, place: lastPlace, mistake: lastMistake } = useOwnComputer();
  const { change, seat, changeOwn, setTrait, isRestored, restore } = useOwnComputer();
  const isWide = useWindowDimensions().width >= WIDE_SCREEN;
  const table = useMemo(() => findTable(gameId, players, board), [gameId, players, board]);
  const { game } = table;
  /** Beside the person there is one place less */
  const sitters = kept.slice(0, joins ? players - 1 : players);
  const playing = toPlaying(sitters, owns, game.id);
  const contest = useContest(table, playing);
  const { isRunning, outcomes, total, run, courses, isUnreachable, start, stop } = contest;
  const mistake = contest.mistake ?? lastMistake;
  const wrongPlace = contest.mistake?.place;
  useEffect(() => {
    if (wrongPlace !== undefined) useOwnComputer.setState({ place: wrongPlace });
  }, [wrongPlace]);

  /** The game on the board. Until somebody chooses one, they are shown one after the other. */
  const [shown, setShown] = useState({ number: 0, isChosen: false });
  /** The one that was shown to its end last */
  const [seenId, setSeenId] = useState(0);
  const results = useRef<HTMLDivElement>(null);
  const show = useCallback((number: number, isChosen: boolean) => {
    setShown({ number, isChosen });
  }, []);
  const choose = useCallback((number: number) => show(number, true), [show]);
  const isNone = outcomes.length === 0;
  const [boardWidth, setBoardWidth] = useState(0);
  useEffect(() => {
    show(0, false);
    // On a phone, what happens is further down than the button that began it
    if (isNone || isWide) return;
    const timer = setTimeout(
      () => results.current?.scrollIntoView({ behavior: 'smooth' }),
      LAID_OUT_MS
    );
    return () => clearTimeout(timer);
    // Turning the phone is no news
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, isNone, show]);
  // The first one, when there are new games and none has been chosen yet
  const course = isNone ? undefined : (courses.current[shown.number] ?? courses.current[0]);
  const isSeen = course !== undefined && course.id === seenId;
  const hasNext = shown.number + 1 < outcomes.length;
  useEffect(() => {
    if (isSeen && hasNext && !shown.isChosen) show(shown.number + 1, false);
  }, [isSeen, hasNext, shown, show]);
  const sample = useMemo(() => createSample(table), [table]);

  useEffect(() => {
    restore();
  }, [restore]);
  if (!isRestored) return null;

  const names = nameSitters(sitters);
  /** The places of one's own, and the one of them that is being made */
  const ownPlaces = sitters.flatMap((sitter, i) => (sitter === 'own' ? [i] : []));
  const place = ownPlaces.includes(lastPlace) ? lastPlace : ownPlaces[0];
  const own = owns[place];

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
            label="誰下"
            value={joins ? 'join' : 'watch'}
            choices={WHO}
            onChange={who => change({ joins: who === 'join' })}
          />
          <Seats label={joins ? '對手' : '座位'} sitters={sitters} onChange={seat} />
          {ownPlaces.length > 1 && (
            <ChoiceRow
              label="正在調"
              value={String(place)}
              choices={ownPlaces.map(i => ({ value: String(i), label: names[i] }))}
              onChange={chosen => useOwnComputer.setState({ place: Number(chosen) })}
            />
          )}
          {own && (
            <ChoiceRow
              label="自訂的"
              value={own.isProgram ? 'program' : 'habits'}
              choices={WAYS}
              onChange={way => changeOwn(place, { isProgram: way === 'program' })}
            />
          )}
          {own?.isProgram && (
            <ProgramEditor
              key={place}
              game={game}
              players={players}
              code={own.code}
              onChange={code => changeOwn(place, { code })}
              mistake={mistake?.place === place ? mistake : null}
            />
          )}
          {own && !own.isProgram && (
            <>
              <ChoiceRow
                label="大腦"
                value={own.brain}
                choices={BRAINS}
                onChange={brain => changeOwn(place, { brain })}
              />
              <Habits
                gameId={game.id}
                character={own.characters[game.id]}
                onTurn={(trait, value) => setTrait(place, game.id, trait, value)}
              />
            </>
          )}
        </View>
        <View style={[styles.part, isWide && styles.half]}>
          {joins ? (
            <Button
              kind="primary"
              label="開始下"
              onPress={() => {
                // Says what is missing
                if (findMissing(playing) >= 0) start(1);
                else playAgainst(table, playing);
              }}
            />
          ) : (
            <>
              <GameCount value={games} onChange={count => change({ games: count })} />
              <Button
                kind="primary"
                label={isRunning ? '停止' : '開打'}
                onPress={isRunning ? stop : () => start(games)}
              />
            </>
          )}
          {isUnreachable && (
            <Text accessibilityRole="alert" style={styles.problem}>
              沒開起來，請連上網路再試
            </Text>
          )}
          <div ref={results} />
          {!isNone && <WinRates outcomes={outcomes} total={total} names={names} />}
          {!isNone && (
            <GameStrip outcomes={outcomes} names={names} shown={shown.number} onShow={choose} />
          )}
          <View onLayout={({ nativeEvent: { layout } }) => setBoardWidth(layout.width)}>
            <Swap id={course?.id ?? game.id + players}>
              {course ? (
                <GameViewer
                  width={boardWidth}
                  course={course}
                  sitters={sitters}
                  onEnd={() => setSeenId(course.id)}
                />
              ) : (
                <Board
                  width={boardWidth}
                  {...showCourse(sample, sample.moves.length, SAMPLE_SITTERS.slice(0, players))}
                />
              )}
            </Swap>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

/** By then the board has its height, so there is something to scroll to */
const LAID_OUT_MS = 150;
const SAMPLE_SITTERS: Sitter[] = ['easy', 'easy', 'easy'];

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
