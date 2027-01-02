/**
 * OwnComputerScreen - Make computers of one's own, each from the habits of a level or from a
 * program, and play against them or see how they do against others
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import { Button } from '../components/Button';
import { ChoiceRow } from '../components/ChoiceRow';
import { ICON_BUTTON_SIZE, IconButton } from '../components/IconButton';
import type { Level } from '../games/types';
import { Sitter, useOwnComputer } from '../store/ownComputer';
import { LEVELS } from '../store/seats';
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

const choicesNow = () => ({
  players: [
    { value: '3', label: t.ruleCards.forThree },
    { value: '2', label: t.ruleCards.forTwo },
  ],
  who: [
    { value: 'watch', label: t.ownComputer.watch },
    { value: 'join', label: t.ownComputer.join },
  ],
  ways: [
    { value: 'habits', label: t.ownComputer.habits },
    { value: 'program', label: t.ownComputer.program },
  ],
  brains: LEVELS.map((level): { value: Level; label: string } => ({
    value: level,
    label: t.levels[level],
  })),
});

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

  const choices = choicesNow();
  const names = nameSitters(sitters);
  /** The places of one's own, and the one of them that is being made */
  const ownPlaces = sitters.flatMap((sitter, i) => (sitter === 'own' ? [i] : []));
  const place = ownPlaces.includes(lastPlace) ? lastPlace : ownPlaces[0];
  const own = owns[place];

  return (
    <View style={[styles.screen, isWide && styles.wideScreen]}>
      <View style={styles.header}>
        <IconButton icon="previous" label={t.common.menu} onPress={onHome} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          accessibilityRole="header"
          style={styles.title}
        >
          {t.home.ownComputer}
        </Text>
        <View style={styles.balance} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, isWide && styles.wideContent]}>
        <View style={[styles.part, isWide && styles.half]}>
          <GamePicker value={table.homeId} onChange={id => change({ gameId: id, board: null })} />
          <ChoiceRow
            label={t.ownComputer.players}
            value={String(players)}
            choices={choices.players}
            onChange={value => change({ players: value === '2' ? 2 : 3 })}
          />
          {table.boards && (
            <Select
              label={t.ownComputer.board}
              value={table.board!}
              choices={table.boards}
              onChange={id => change({ board: id })}
            />
          )}
          <ChoiceRow
            label={t.ownComputer.who}
            value={joins ? 'join' : 'watch'}
            choices={choices.who}
            onChange={who => change({ joins: who === 'join' })}
          />
          <Seats
            label={joins ? t.ownComputer.rivals : t.ownComputer.seats}
            sitters={sitters}
            onChange={seat}
          />
          {ownPlaces.length > 1 && (
            <ChoiceRow
              label={t.ownComputer.tuning}
              value={String(place)}
              choices={ownPlaces.map(i => ({ value: String(i), label: names[i] }))}
              onChange={chosen => useOwnComputer.setState({ place: Number(chosen) })}
            />
          )}
          {own && (
            <ChoiceRow
              label={t.ownComputer.kind}
              value={own.isProgram ? 'program' : 'habits'}
              choices={choices.ways}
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
                label={t.ownComputer.brain}
                value={own.brain}
                choices={choices.brains}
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
              label={t.ownComputer.play}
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
                label={isRunning ? t.ownComputer.stop : t.ownComputer.begin}
                onPress={isRunning ? stop : () => start(games)}
              />
            </>
          )}
          {isUnreachable && (
            <Text accessibilityRole="alert" style={styles.problem}>
              {t.ownComputer.unreachable}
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
