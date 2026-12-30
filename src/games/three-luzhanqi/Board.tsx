/**
 * Board - Setting up the own army, and playing
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { useLatestSpeed } from '../../ui/playbackSpeed';
import { BoardProps } from '../types';
import { Button } from '../../components/Button';
import { COLORS } from '../../ui/theme';
import { ArmyPiece, SIDE_COLORS } from './ArmyPiece';
import { Ground } from './Ground';
import {
  ArmyAction,
  ArmyState,
  NOBODY,
  engine,
  isHeld,
  isPreparing,
  kindOf,
  sideOf,
} from './engine';
import { Spot, layOut, widthFor } from './geometry';
import { swap } from './layouts';
import { ARMY_SIZE, CENTRE, GROUND, SLOT_SPOTS, isBase, isCamp } from './map';
import { FLAG, nameKind, MINE, UNKNOWN, canMove, canStartAt } from './pieces';
import { describeRival } from './notes';

const WOOD = require('../../../assets/game/board.jpg');
const FRAME = 7;
const SLIDE_MS = 320;
const SETUP_HEIGHT = 50;

/** Why a piece cannot stand somewhere; only these three are bound to a place */
const whyNotThere = (kind: string): string =>
  kind === MINE
    ? t.armyChess.mineBehind
    : kind === FLAG
      ? t.armyChess.flagInBase
      : t.armyChess.bombNotInFront;

export const Board: React.FC<BoardProps<ArmyState, ArmyAction>> = ({
  state,
  player,
  viewer: ownSide,
  recent,
  suggestion,
  width: widest,
  height,
  onAction,
  onHint,
}) => {
  const viewer = player ?? ownSide ?? 0;
  const sides = state.out.length;
  const width = widthFor(sides, widest, height);
  const innerWidth = Math.floor(width) - FRAME * 2;
  const innerHeight = Math.floor(height) - FRAME * 2;
  const geometry = useMemo(
    () => layOut(sides, innerWidth, innerHeight, viewer),
    [sides, innerWidth, innerHeight, viewer]
  );
  const { spots, pieceWidth, pieceHeight } = geometry;
  /** Those of sides that are out, as text so that the ground is drawn again only when one falls */
  const openBases = state.out.flatMap((isOut, side) => (isOut && sides > 2 ? [side] : [])).join();

  const [selected, setSelected] = useState<number | null>(null);
  const [offer, setOffer] = useState(0);
  const [changed, setChanged] = useState<string | null>(null);

  const isSettingUp = player !== null && isPreparing(state) && state.armies[player] === '';
  const offers = isSettingUp ? state.offers[viewer] : [];
  const suggested = suggestion?.type === 'setup' ? suggestion.layout : null;
  const layout = changed ?? offers[offer % Math.max(offers.length, 1)];

  // The hint button hands over a whole setup
  useEffect(() => {
    if (suggested) setChanged(suggested);
  }, [suggested]);

  // What is picked up never outlives the position it was picked up in
  const board = state.board;
  useEffect(() => {
    setSelected(null);
    onHint(isSettingUp ? t.armyChess.swapTwo : null);
  }, [board, isSettingUp, onHint]);

  const targets = useMemo(() => {
    if (selected === null || isSettingUp || player === null) return [];
    if (sideOf(board[selected]) !== player) return [];
    return engine
      .legalActions(state, player)
      .flatMap(action => (action.type === 'move' && action.from === selected ? [action.to] : []));
  }, [board, isSettingUp, player, selected, state]);

  const shownKind = (piece: number) =>
    isSettingUp && sideOf(piece) === viewer ? layout[piece % ARMY_SIZE] : kindOf(state, piece);

  const pressWhileSettingUp = (node: number) => {
    const piece = board[node];
    if (piece === NOBODY || sideOf(piece) !== viewer) return;
    if (selected === null || selected === node) {
      setSelected(selected === null ? node : null);
      return;
    }
    const [a, b] = [board[selected] % ARMY_SIZE, piece % ARMY_SIZE];
    const next = swap(layout, a, b);
    if (next) {
      setChanged(next);
      onHint(t.armyChess.swapTwo);
    } else {
      onHint(whyNotThere(canStartAt(layout[a], b) ? layout[b] : layout[a]));
    }
    setSelected(null);
  };

  const press = (node: number) => {
    if (player === null) return;
    if (isSettingUp) return pressWhileSettingUp(node);
    const piece = board[node];

    if (selected !== null && targets.includes(node)) {
      setSelected(null);
      onHint(null);
      onAction({ type: 'move', from: selected, to: node });
    } else if (piece === NOBODY || node === selected) {
      setSelected(null);
      onHint(null);
    } else if (sideOf(piece) !== player) {
      setSelected(node);
      onHint(describeRival(state, piece, player));
    } else if (!canMove(kindOf(state, piece))) {
      setSelected(null);
      onHint(t.armyChess.cannotMove(nameKind(kindOf(state, piece))));
    } else if (isHeld(state, node)) {
      setSelected(null);
      onHint(t.armyChess.stuckInBase);
    } else {
      setSelected(node);
      onHint(null);
    }
  };

  // The buttons of the setup lie in the middle, between the front rows
  const [farFront, ownFront] = [spots[((viewer + 1) % sides) * GROUND], spots[viewer * GROUND]];
  const setupTop =
    (farFront.y + farFront.height / 2 + ownFront.y - ownFront.height / 2 - SETUP_HEIGHT) / 2;

  const isLookedAt =
    selected !== null && board[selected] !== NOBODY && sideOf(board[selected]) !== viewer;
  /** Where the piece in hand may go while setting up, if it is one of the few with limits */
  const allowed =
    isSettingUp && selected !== null && [FLAG, MINE].includes(shownKind(board[selected]))
      ? SLOT_SPOTS.flatMap((spot, slot) => {
          const kind = shownKind(board[selected]);
          const node = viewer * GROUND + spot;
          return canStartAt(kind, slot) && node !== selected ? [node] : [];
        })
      : [];

  return (
    <View style={[styles.frame, { width: Math.floor(width), height: Math.floor(height) }]}>
      <View style={styles.wood}>
        <Image source={WOOD} fadeDuration={0} resizeMode="cover" style={styles.woodPicture} />
      </View>
      <View style={{ width: innerWidth, height: innerHeight }}>
        <Ground sides={sides} geometry={geometry} openBases={openBases} />

        {recent.map(
          ({ player: actor, action }) =>
            action.type === 'move' && (
              <React.Fragment key={actor}>
                <Patch spot={spots[action.from]} geometry={geometry} style={styles.lastFrom} />
                <Patch
                  testID={`last-action-${action.to}`}
                  spot={spots[action.to]}
                  geometry={geometry}
                  style={styles.lastTo}
                />
              </React.Fragment>
            )
        )}
        {selected !== null && !isLookedAt && (
          <Patch
            testID="picked-up"
            spot={spots[selected]}
            geometry={geometry}
            style={styles.picked}
          />
        )}

        {board.map((piece, node) =>
          piece === NOBODY ? null : (
            <MovingPiece
              key={piece}
              spots={spots}
              node={node}
              isPicked={node === selected && !isLookedAt}
              width={pieceWidth}
              height={pieceHeight}
            >
              <ArmyPiece
                side={sideOf(piece)}
                kind={shownKind(piece)}
                width={pieceWidth}
                height={pieceHeight}
              />
            </MovingPiece>
          )
        )}
        <Fallen state={state} spots={spots} width={pieceWidth} height={pieceHeight} />

        {board.map((_, node) => {
          const spot = spots[node];
          const isTarget = targets.includes(node);
          const isTaken = isTarget && board[node] !== NOBODY;
          const isSuggested =
            suggestion?.type === 'move' && [suggestion.from, suggestion.to].includes(node);
          const ring = {
            width: pieceWidth * spot.scale + 5,
            height: pieceHeight * spot.scale + 5,
          };
          return (
            <Pressable
              key={node}
              testID={`cell-${node}`}
              accessibilityRole="button"
              accessibilityLabel={describeNode(node, board[node], shownKind, isTarget)}
              onPress={() => press(node)}
              style={[
                styles.cell,
                {
                  left: spot.x - spot.width / 2,
                  top: spot.y - spot.height / 2,
                  width: spot.width,
                  height: spot.height,
                },
              ]}
            >
              {isSuggested && (
                <View testID={`suggested-${node}`} style={[styles.suggested, ring]} />
              )}
              {isTaken && <View testID={`target-${node}`} style={[styles.capture, ring]} />}
              {((isTarget && !isTaken) || allowed.includes(node)) && (
                <View
                  testID={`target-${node}`}
                  style={[styles.dot, dotSize(Math.max(13, pieceHeight * spot.scale * 0.42))]}
                />
              )}
              {isLookedAt && node === selected && <Corners {...ring} />}
            </Pressable>
          );
        })}

        {isSettingUp && (
          <View style={[styles.setup, { top: setupTop, left: (innerWidth - 264) / 2 }]}>
            <Button
              label={t.armyChess.nextSetup}
              onPress={() => {
                setChanged(null);
                setSelected(null);
                setOffer(offer + 1);
              }}
              style={styles.setupButton}
            />
            <Button
              kind="primary"
              label={t.armyChess.begin}
              onPress={() => onAction({ type: 'setup', layout })}
              style={styles.setupButton}
            />
          </View>
        )}
      </View>
    </View>
  );
};

const dotSize = (size: number) => ({ width: size, height: size, borderRadius: size / 2 });

function describeNode(
  node: number,
  piece: number,
  kindShown: (piece: number) => string,
  isTarget: boolean
): string {
  const { place } = t.armyChess;
  const ground = isCamp(node)
    ? place.camp
    : isBase(node)
      ? place.base
      : node >= CENTRE
        ? place.crossing
        : place.station;
  const owner = node >= CENTRE ? '' : t.sides.short[SIDE_COLORS[Math.floor(node / GROUND)]];
  const parts = [place.numbered(owner, ground, (node % GROUND) + 1)];
  if (piece === NOBODY) {
    parts.push(place.empty);
    if (isTarget) parts.push(place.canGo);
  } else {
    const kind = kindShown(piece);
    const side = t.sides.names[SIDE_COLORS[sideOf(piece)]];
    parts.push(kind === UNKNOWN ? place.hidden(side) : place.piece(side, nameKind(kind)));
    if (isTarget) parts.push(place.canAttack);
  }
  return parts.join(t.marks.comma);
}

interface PatchProps {
  testID?: string;
  spot: Spot;
  geometry: { pieceWidth: number; pieceHeight: number };
  style: object;
}

/** Highlight behind a point */
const Patch: React.FC<PatchProps> = ({ testID, spot, geometry, style }) => {
  const width = geometry.pieceWidth * spot.scale + 6;
  const height = geometry.pieceHeight * spot.scale + 6;
  return (
    <View
      testID={testID}
      style={[
        styles.patch,
        { width, height, left: spot.x - width / 2, top: spot.y - height / 2 },
        style,
      ]}
    />
  );
};

interface MovingPieceProps {
  /** All points; a new list means that the board itself has changed */
  spots: Spot[];
  node: number;
  isPicked: boolean;
  width: number;
  height: number;
  children: React.ReactNode;
}

/** Slides to its new point, growing or shrinking on the way */
const MovingPiece: React.FC<MovingPieceProps> = ({
  spots,
  node,
  isPicked,
  width,
  height,
  children,
}) => {
  const { x, y, scale } = spots[node];
  const place = useRef(new Animated.ValueXY({ x, y })).current;
  const size = useRef(new Animated.Value(scale)).current;
  const drawn = useRef({ spots, node });
  const [isMoving, setIsMoving] = useState(false);
  const speed = useLatestSpeed();

  useEffect(() => {
    const from = drawn.current;
    drawn.current = { spots, node };
    const toSize = scale * (isPicked ? 1.1 : 1);
    if (from.spots !== spots) {
      // The board was measured again or turned: stay in place instead of sliding there
      place.stopAnimation();
      size.stopAnimation();
      place.setValue({ x, y });
      size.setValue(toSize);
      return;
    }
    const hasMoved = from.node !== node;
    const duration = hasMoved ? SLIDE_MS / speed.current : 120;
    const easing = Easing.inOut(Easing.quad);
    if (hasMoved) setIsMoving(true);
    Animated.parallel([
      Animated.timing(place, { toValue: { x, y }, duration, easing, useNativeDriver: true }),
      Animated.timing(size, { toValue: toSize, duration, easing, useNativeDriver: true }),
    ]).start(() => setIsMoving(false));
  }, [isPicked, node, place, scale, size, spots, x, y, speed]);

  return (
    <Animated.View
      style={[
        styles.piece,
        { left: -width / 2, top: -height / 2, zIndex: isMoving || isPicked ? 2 : 1 },
        { transform: [{ translateX: place.x }, { translateY: place.y }, { scale: size }] },
      ]}
    >
      {children}
    </Animated.View>
  );
};

/** The pieces the last clash took away: the attacker arrives first, then they fade */
const Fallen: React.FC<{ state: ArmyState; spots: Spot[]; width: number; height: number }> = ({
  state,
  spots,
  width,
  height,
}) => {
  const seen = useRef(state.clashes.length);
  const shown = useRef(-1);
  const count = state.clashes.length;
  // Only a clash that was just fought, not one brought back by undo or continue
  const { last } = state;
  if (count === seen.current + 1) shown.current = count;
  else if (count !== seen.current || !last?.met) shown.current = -1;
  seen.current = count;

  if (!last?.met || shown.current !== count) return null;
  const { met, piece, from, to } = last;
  const ghosts = [
    ...(met.outcome !== 'defender' ? [{ piece: met.piece, start: to }] : []),
    ...(met.outcome !== 'attacker' ? [{ piece, start: from }] : []),
  ];
  return (
    <>
      {ghosts.map(ghost => (
        <Ghost
          key={`${count}-${ghost.piece}`}
          testID={`fallen-${ghost.piece}`}
          from={spots[ghost.start]}
          to={spots[to]}
          width={width}
          height={height}
        >
          <ArmyPiece
            side={sideOf(ghost.piece)}
            kind={kindOf(state, ghost.piece)}
            width={width}
            height={height}
          />
        </Ghost>
      ))}
    </>
  );
};

interface GhostProps {
  testID: string;
  from: Spot;
  to: Spot;
  width: number;
  height: number;
  children: React.ReactNode;
}

const Ghost: React.FC<GhostProps> = ({ testID, from, to, width, height, children }) => {
  const progress = useRef(new Animated.Value(0)).current;
  const speed = useLatestSpeed();
  useEffect(() => {
    Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: SLIDE_MS / speed.current,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(progress, {
        toValue: 2,
        duration: 220 / speed.current,
        useNativeDriver: true,
      }),
    ]).start();
  }, [progress, speed]);
  const between = (a: number, b: number, end = b) =>
    progress.interpolate({ inputRange: [0, 1, 2], outputRange: [a, b, end] });

  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      style={[
        styles.piece,
        { left: -width / 2, top: -height / 2, zIndex: 2, opacity: between(1, 1, 0) },
        {
          transform: [
            { translateX: between(from.x, to.x) },
            { translateY: between(from.y, to.y) },
            { scale: between(from.scale, to.scale, to.scale * 0.6) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

/** Four corners around a piece that is only looked at */
const Corners: React.FC<{ width: number; height: number }> = ({ width, height }) => (
  <View testID="looked-at" style={[styles.corners, { width, height }]}>
    {[styles.topLeft, styles.topRight, styles.bottomLeft, styles.bottomRight].map((corner, i) => (
      <View key={i} style={[styles.corner, corner]} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  frame: { padding: FRAME, borderRadius: 12, backgroundColor: COLORS.boardFrame },
  wood: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    right: 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: COLORS.board,
  },
  woodPicture: { width: '100%', height: '100%' },
  piece: { position: 'absolute' },
  patch: { position: 'absolute', borderRadius: 7 },
  lastFrom: { backgroundColor: 'rgba(255, 246, 214, 0.6)' },
  lastTo: { backgroundColor: 'rgba(255, 246, 214, 0.98)' },
  picked: { backgroundColor: COLORS.select, transform: [{ scale: 1.12 }] },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center', zIndex: 3 },
  dot: { backgroundColor: COLORS.move, borderWidth: 2, borderColor: COLORS.accentText },
  capture: { borderWidth: 3, borderRadius: 7, borderColor: COLORS.capture },
  suggested: {
    position: 'absolute',
    borderWidth: 3,
    borderRadius: 7,
    borderColor: COLORS.suggest,
  },
  corners: { position: 'absolute' },
  corner: { position: 'absolute', width: 8, height: 8, borderColor: COLORS.inspect },
  topLeft: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  topRight: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  setup: { position: 'absolute', width: 264, flexDirection: 'row', gap: 12, zIndex: 4 },
  setupButton: { flex: 1 },
});
