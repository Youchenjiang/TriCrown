/**
 * Ground - The empty board: railways, roads, camps and headquarters
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { COLORS } from '../../ui/theme';
import { Geometry } from './geometry';
import { isBase, isCamp, mapFor, nodeAt, placeOf } from './map';

interface Point {
  x: number;
  y: number;
}

/** A straight stroke from a to b */
const Stroke: React.FC<{ a: Point; b: Point; thick: number; color: string }> = ({
  a,
  b,
  thick,
  color,
}) => {
  // Half a stroke longer at both ends, so that corners close
  const length = Math.hypot(b.x - a.x, b.y - a.y) + thick;
  return (
    <View
      style={{
        position: 'absolute',
        left: (a.x + b.x) / 2 - length / 2,
        top: (a.y + b.y) / 2 - thick / 2,
        width: length,
        height: thick,
        backgroundColor: color,
        transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }],
      }}
    />
  );
};

const RAIL = '#5B3516';
const RAIL_LIGHT = '#F1DDB5';

/** Points along a railway, with a round turn where it goes back up between the two rivals */
function trace(line: number[], spots: Geometry['spots']): Point[] {
  const points: Point[] = [];
  line.forEach((node, i) => {
    const here = spots[node];
    const before = spots[line[i - 1]];
    if (before && Math.abs(before.y - here.y) < 0.5 && i === line.length / 2 && line.length > 5) {
      const radius = Math.abs(here.x - before.x) / 2;
      for (let step = 0; step <= 8; step++) {
        const angle = (Math.PI * step) / 8;
        points.push({
          x: (before.x + here.x) / 2 + (Math.cos(angle) * (before.x - here.x)) / 2,
          y: here.y + here.height * 0.5 + Math.sin(angle) * Math.min(radius, here.height * 0.5),
        });
      }
    }
    points.push(here);
  });
  return points;
}

/** Between two armies that face each other nobody gets past these */
const Mountains: React.FC<{ spots: Geometry['spots'] }> = ({ spots }) => (
  <>
    {[1, 3].map(col => {
      const [own, far] = [spots[nodeAt(0, 0, col)], spots[nodeAt(1, 0, 4 - col)]];
      const size = Math.min(Math.abs(own.y - far.y) - own.height - 6, own.width - 6);
      return (
        <View
          key={col}
          style={[
            styles.mountain,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              left: own.x - size / 2,
              top: (own.y + far.y - size) / 2,
            },
          ]}
        >
          <Text allowFontScaling={false} style={[styles.name, { fontSize: size * 0.3 }]}>
            {t.armyChess.mountains}
          </Text>
        </View>
      );
    })}
  </>
);

interface GroundProps {
  sides: number;
  geometry: Geometry;
  /** Sides whose headquarters hold nobody any more, such as '0,2' */
  openBases: string;
}

export const Ground: React.FC<GroundProps> = React.memo(({ sides, geometry, openBases }) => {
  const { spots, pieceWidth, pieceHeight } = geometry;
  const { nodes, railways, roads } = mapFor(sides);
  const rails = railways.map(line => trace(line, spots));
  const strokes = (thick: number, color: string) =>
    rails.flatMap((points, line) =>
      points
        .slice(1)
        .map((b, i) => (
          <Stroke key={`${thick}-${line}-${i}`} a={points[i]} b={b} thick={thick} color={color} />
        ))
    );

  return (
    <View style={StyleSheet.absoluteFill}>
      {roads.map(([a, b]) => (
        <Stroke key={`${a}-${b}`} a={spots[a]} b={spots[b]} thick={1.5} color={COLORS.boardLine} />
      ))}
      {strokes(5, RAIL)}
      {strokes(1.5, RAIL_LIGHT)}
      {sides === 2 && <Mountains spots={spots} />}
      {Array.from({ length: nodes }, (_, node) => {
        const { x, y, scale } = spots[node];
        const width = pieceWidth * scale;
        const height = pieceHeight * scale;
        const round = Math.min(width, height);
        const size = isCamp(node)
          ? { width: round, height: round, borderRadius: round / 2 }
          : { width: width * 0.86, height: height * 0.7, borderRadius: 4 * scale };
        return (
          <View
            key={node}
            style={[
              styles.place,
              isCamp(node) && styles.camp,
              isBase(node) && !openBases.includes(String(placeOf(node).side)) && styles.base,
              size,
              { left: x - size.width / 2, top: y - size.height / 2 },
            ]}
          />
        );
      })}
    </View>
  );
});
Ground.displayName = 'Ground';

const styles = StyleSheet.create({
  place: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: COLORS.boardLine,
    backgroundColor: '#F0D3A1',
  },
  camp: { borderWidth: 2.5, borderColor: COLORS.boardLine, backgroundColor: '#F8E9CB' },
  mountain: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.boardLine,
    backgroundColor: 'rgba(140, 90, 43, 0.22)',
  },
  name: { fontWeight: 'bold', color: '#5B3516', includeFontPadding: false },
  base: { borderColor: '#5B3516', backgroundColor: '#8C5A2B' },
});
