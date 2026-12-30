/**
 * LineUpBoard - Choose which five pieces to bring, and on which circles they stand. The others are
 * shown once they are ready too.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { Button } from '../../components/Button';
import { COLORS, MAX_FONT_SCALE } from '../../ui/theme';
import type { BoardProps } from '../types';
import { Arena } from './Arena';
import { ARENA, Action, State, isLiningUp, playerCountOf } from './engine';
import { Ground, circle } from './Ground';
import {
  COLUMN_EDGE,
  GAP,
  NO_SCROLLING,
  TALLEST,
  TRAY_GAP,
  layoutOfOwnPart,
  splitForChoosing,
} from './layout';
import { Below, Piece, boxOf, placeOf } from './Piece';
import type { Spot } from './physics';
import { CIRCLES, TEAMS, Team, countKind, turnToSeat } from './places';
import { sidesOf } from './sides';
import { MOST_OF_A_KIND, SIZE, UNITS } from './units';

/** A finger this near to a circle means that one, in dp */
const NEAR = 40;
/** Moved less than this, it was a tap */
const TAP = 8;

/** What this person last brought, until the app is closed */
let chosen: Team = TEAMS[0];

interface Held {
  /** Place in the team */
  member: number;
  /** Where the finger came down on the page, and how far it went since */
  finger: Spot;
  by: Spot;
}

/** A finger that came down on the tray */
interface Reach {
  /** Where the board begins on the page, once that is known */
  origin: Spot | null;
  finger: Spot;
}

/** A kind on its way from the tray, and where the finger is on the board */
interface Carried {
  kind: number;
  at: Spot;
}

export const LineUpBoard: React.FC<BoardProps<State, Action>> = ({
  state,
  player,
  viewer,
  suggestion,
  width,
  height,
  isSideways = false,
  onAction,
  onHint,
}) => {
  const playerCount = playerCountOf(state);
  const shownPlayer = player ?? viewer ?? 0;
  const color = sidesOf(playerCount)[shownPlayer];
  // The same while one waits for the others, so that nothing moves
  const split = splitForChoosing(width, height, isSideways);
  const { sandWidth, sandHeight, trayWidth, trayHeight, kindHeight } = split;
  const buttonWidth = split.areButtonsStacked ? styles.wide : styles.half;
  const isWaiting = player === null;
  const layout = useMemo(() => layoutOfOwnPart(sandWidth, sandHeight), [sandWidth, sandHeight]);
  const { unit, middle, toScreen } = layout;

  const [team, setTeam] = useState<Team>(chosen);
  const [offer, setOffer] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  /** A kind that was chosen before the piece it is to replace */
  const [wanted, setWanted] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const holding = useRef<Held | null>(null);
  const hold = (next: Held | null) => {
    holding.current = next;
    setHeld(next);
  };
  const board = useRef<View>(null);
  const reach = useRef<Reach | null>(null);
  const [carried, setCarried] = useState<Carried | null>(null);
  // Turning the phone moves everything away from under the finger
  useEffect(() => {
    hold(null);
    setCarried(null);
  }, [layout]);

  const kindNow = picked === null ? wanted : team[picked][1];
  const { units } = t.tanQi;
  const hint = isWaiting
    ? t.tanQi.waitForOthers
    : (note ??
      (kindNow === null
        ? t.tanQi.pressPiece
        : wanted !== null
          ? t.tanQi.pressToChange(units[wanted].word)
          : t.tanQi.unit(units[kindNow].word, units[kindNow].skill)));
  useEffect(() => onHint(hint), [hint, onHint]);

  const bring = (next: Team) => {
    setTeam(next);
    setPicked(null);
    setWanted(null);
    setNote(null);
  };
  // The hint button offers one of the ready-made ones
  useEffect(() => {
    if (suggestion && isLiningUp(suggestion)) bring(suggestion.team);
  }, [suggestion]);

  /** To another circle; whoever stands there comes here */
  const moveTo = (member: number, to: number) => {
    const from = team[member][0];
    setTeam(
      team.map(([at, kind], i) => [i === member ? to : at === to ? from : at, kind] as Team[number])
    );
    setNote(null);
  };
  const circleAt = ([x, y]: Spot, isFigure: boolean): number | null => {
    const distances = CIRCLES.map((spot, i) => {
      const [cx, cy] = toScreen(spot);
      const isTaken = team.some(([at]) => at === i);
      // People touch the figure rather than its base
      const up = isFigure && isTaken ? TALLEST * 0.3 * unit : 0;
      return Math.sqrt((cx - x) ** 2 + (cy - up - y) ** 2);
    });
    const nearest = distances.indexOf(Math.min(...distances));
    return distances[nearest] <= NEAR ? nearest : null;
  };

  const memberAt = (spot: Spot): number => {
    const at = circleAt(spot, true);
    return team.findIndex(([place]) => place === at);
  };
  const replace = (member: number, kind: number) => {
    setTeam(team.map(([at, old], i) => [at, i === member ? kind : old] as Team[number]));
    setNote(null);
  };
  /** Says so when no more of that kind can come */
  const isFull = (kind: number): boolean => {
    const isMost = countKind(team, kind) >= MOST_OF_A_KIND;
    if (isMost) setNote(t.tanQi.mostOf(units[kind].word, MOST_OF_A_KIND));
    return isMost;
  };

  const start = ({
    nativeEvent: { locationX, locationY, pageX, pageY },
  }: GestureResponderEvent) => {
    const at = circleAt([locationX, locationY], true);
    const member = team.findIndex(([place]) => place === at);
    if (member >= 0) hold({ member, finger: [pageX, pageY], by: [0, 0] });
    else if (at !== null && picked !== null) {
      moveTo(picked, at);
      setPicked(null);
    }
  };
  const move = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const now = holding.current;
    if (now) hold({ ...now, by: [pageX - now.finger[0], pageY - now.finger[1]] });
  };
  const letGo = () => {
    const now = holding.current;
    hold(null);
    if (!now) return;
    const { member, by } = now;
    setWanted(null);
    if (Math.abs(by[0]) + Math.abs(by[1]) < TAP) {
      if (wanted !== null && wanted !== team[member][1]) return replace(member, wanted);
      setPicked(picked === member ? null : member);
      setNote(null);
      return;
    }
    const [x, y] = toScreen(CIRCLES[team[member][0]]);
    const to = circleAt([x + by[0], y + by[1]], false);
    if (to !== null) moveTo(member, to);
    setPicked(null);
  };

  /** Either the kind or the piece can be tapped first */
  const chooseKind = (kind: number) => {
    if (kind === kindNow) {
      setPicked(null);
      setWanted(null);
      setNote(null);
    } else if (isFull(kind)) setWanted(null);
    else if (picked !== null) replace(picked, kind);
    else {
      setWanted(kind);
      setNote(null);
    }
  };

  // Or a kind is carried from the tray to the piece it is to replace
  const touchTray = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const now: Reach = { origin: null, finger: [pageX, pageY] };
    reach.current = now;
    board.current?.measure((_x, _y, _width, _height, left, top) => (now.origin = [left, top]));
    return false; // It may still be a tap
  };
  const isCarrying = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const now = reach.current;
    if (isWaiting || !now?.origin) return false;
    return Math.abs(pageX - now.finger[0]) + Math.abs(pageY - now.finger[1]) >= TAP;
  };
  const onBoard = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent): Spot => {
    const [left, top] = reach.current!.origin!;
    return [pageX - left, pageY - top];
  };
  const takeKind = (event: GestureResponderEvent) => {
    const { origin, finger } = reach.current!;
    const part = isSideways
      ? (finger[1] - origin![1] - COLUMN_EDGE) / (trayHeight + TRAY_GAP)
      : (finger[0] - origin![0] - (width - trayWidth) / 2) / (trayWidth + TRAY_GAP);
    const kind = Math.floor(part * UNITS.length);
    setPicked(null);
    setWanted(null);
    if (UNITS[kind] && !isFull(kind)) {
      setNote(null);
      setCarried({ kind, at: onBoard(event) });
    }
  };
  const dropKind = (event: GestureResponderEvent) => {
    setCarried(null);
    const member = memberAt(onBoard(event));
    if (carried && member >= 0) replace(member, carried.kind);
  };
  const goOn = () => {
    chosen = team;
    setPicked(null);
    setWanted(null);
    onAction({ team });
  };
  const offerNext = () => {
    const next = (offer + 1) % TEAMS.length;
    setOffer(next);
    bring(TEAMS[next]);
  };

  // Once ready, they stand where the game has them
  const from = shownPlayer * SIZE;
  const shown: { spot: Spot; kind: number }[] = isWaiting
    ? turnToSeat(
        state.spots.slice(from, from + SIZE) as Spot[],
        (playerCount - shownPlayer) % playerCount,
        playerCount
      ).map((spot, i) => ({ spot, kind: state.kinds[from + i] }))
    : team.map(([at, kind]) => ({ spot: CIRCLES[at], kind }));
  const order = shown
    .map((one, member) => ({ ...one, member }))
    .sort((a, b) => a.spot[1] - b.spot[1])
    .sort((a, b) => Number(a.member === held?.member) - Number(b.member === held?.member));

  /** Whether a piece stands out: chosen itself, or one the chosen kind can replace */
  const isRinged = (member: number, kind: number) =>
    carried
      ? member === memberAt(carried.at)
      : wanted === null
        ? picked === member
        : wanted !== kind;

  // Turned, the words stand beside the figures instead of below
  const [wordsBelow, wordsBeside] = isSideways ? [6, 50] : [32, 0];
  const kindWidth = isSideways ? trayWidth : trayWidth / SIZE;
  const trayUnit = Math.min(
    (kindHeight - wordsBelow - 2) / 345,
    (kindWidth - wordsBeside - 8) / 300
  );
  return (
    <View
      ref={board}
      collapsable={false}
      style={[{ width, height }, isSideways && styles.sideways]}
    >
      <View
        testID="line-up"
        style={[{ width: sandWidth, height: sandHeight }, styles.sand, NO_SCROLLING]}
        onStartShouldSetResponder={() => player !== null}
        onResponderTerminationRequest={() => false}
        onResponderGrant={start}
        onResponderMove={move}
        onResponderRelease={letGo}
        onResponderTerminate={() => hold(null)}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Arena
            {...{ middle, unit }}
            width={sandWidth}
            height={sandHeight}
            radius={ARENA}
            nextRadius={null}
          />
          {CIRCLES.map((spot, i) => (
            <Ground key={i} at={toScreen(spot)} reach={92 * unit}>
              <View
                testID={`circle-${i}`}
                style={[
                  circle(92 * unit, 92 * unit),
                  styles.circle,
                  picked !== null && styles.free,
                ]}
              />
            </Ground>
          ))}
          {order.map(({ spot, kind, member }) => {
            const [x, y] = toScreen(spot);
            const [dx, dy] = held?.member === member ? held.by : [0, 0];
            const look = { kind, color, unit };
            return (
              <View
                key={member}
                testID={`member-${member}`}
                accessibilityLabel={t.tanQi.units[kind].word}
                style={[styles.piece, placeOf([x + dx, y + dy], unit)]}
              >
                <Below {...look} ring={isRinged(member, kind) ? 'own' : null} />
                <Piece {...look} />
              </View>
            );
          })}
        </View>
      </View>
      <View style={isSideways && styles.choice}>
        <View
          testID="tray"
          style={[
            styles.tray,
            { width: trayWidth, height: trayHeight },
            isSideways && styles.column,
            isWaiting && styles.waiting,
            NO_SCROLLING,
          ]}
          onStartShouldSetResponderCapture={touchTray}
          onMoveShouldSetResponderCapture={isCarrying}
          onResponderTerminationRequest={() => false}
          onResponderGrant={takeKind}
          onResponderMove={event => carried && setCarried({ ...carried, at: onBoard(event) })}
          onResponderRelease={dropKind}
          onResponderTerminate={() => setCarried(null)}
        >
          {units.map(({ word, skill }, kind) => {
            const count = shown.filter(one => one.kind === kind).length;
            const { width: boxWidth, height: boxHeight } = boxOf(trayUnit);
            return (
              <Pressable
                key={kind}
                testID={`kind-${kind}`}
                accessibilityRole="button"
                accessibilityLabel={[word, skill, t.tanQi.brings(count)].join(t.marks.comma)}
                disabled={isWaiting || undefined}
                accessibilityState={{ selected: kindNow === kind }}
                onPress={() => chooseKind(kind)}
                style={({ pressed }) => [
                  styles.kind,
                  (carried?.kind ?? kindNow) === kind && styles.kindNow,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: isSideways ? (kindWidth - wordsBeside) / 2 : '50%',
                    top: kindHeight - wordsBelow - 50 * trayUnit - boxHeight / 2,
                    marginLeft: -boxWidth / 2,
                  }}
                >
                  <Piece kind={kind} color={color} unit={trayUnit} />
                </View>
                <View style={[styles.label, isSideways && styles.beside]}>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.word}>
                    {word}
                  </Text>
                  {Array.from({ length: MOST_OF_A_KIND }, (_, i) => (
                    <View key={i} style={[styles.dot, i < count && styles.used]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View
          style={[
            styles.buttons,
            split.areButtonsStacked ? styles.lowButtons : { height: split.buttonHeight },
          ]}
        >
          <Button
            label={t.tanQi.nextTeam}
            onPress={offerNext}
            disabled={isWaiting}
            style={[styles.button, isSideways && buttonWidth, { minHeight: split.buttonHeight }]}
          />
          <Button
            label={t.tanQi.begin}
            kind="primary"
            onPress={goOn}
            disabled={isWaiting}
            style={[styles.button, isSideways && buttonWidth, { minHeight: split.buttonHeight }]}
          />
        </View>
      </View>
      {carried && (
        <View
          testID="carried"
          pointerEvents="none"
          // The figure is under the finger, not its base
          style={[
            styles.piece,
            placeOf([carried.at[0], carried.at[1] + TALLEST * 0.3 * unit], unit),
          ]}
        >
          <Piece kind={carried.kind} color={color} unit={unit} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  sand: { overflow: 'hidden', borderRadius: 14 },
  piece: { position: 'absolute' },
  circle: {
    borderWidth: 2,
    borderColor: 'rgba(255, 250, 235, 0.85)',
    backgroundColor: 'rgba(122, 74, 33, 0.14)',
  },
  free: { borderColor: '#FFC21F' },
  tray: { flexDirection: 'row', gap: TRAY_GAP, marginTop: GAP, alignSelf: 'center' },
  waiting: { opacity: 0.4 },
  kind: {
    flex: 1,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  kindNow: { borderColor: '#FFC21F', backgroundColor: '#FFF0C9' },
  pressed: { opacity: 0.7 },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: 26,
  },
  word: { marginRight: 2, fontSize: 17, fontWeight: 'bold', color: COLORS.text },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
  },
  used: { backgroundColor: COLORS.accent },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: GAP,
  },
  button: { width: 130, paddingHorizontal: 6 },
  // With the phone turned
  sideways: { flexDirection: 'row' },
  choice: { marginLeft: GAP, paddingVertical: COLUMN_EDGE },
  column: { flexDirection: 'column', marginTop: 0 },
  lowButtons: { flexDirection: 'column', gap: GAP },
  beside: { position: 'absolute', right: 6, top: 0, bottom: 0, height: 'auto' },
  wide: { width: '100%' },
  half: { flex: 1, width: 'auto', paddingHorizontal: 2 },
});
