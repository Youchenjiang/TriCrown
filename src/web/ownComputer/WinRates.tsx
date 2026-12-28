/**
 * WinRates - How often it won against each level, next to what an equal one would
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../ui/theme';
import { LEVELS, LEVEL_NAMES, Tallies } from './useContest';

export const WinRates: React.FC<{ tallies: Tallies; players: number }> = ({ tallies, players }) => {
  const even = Math.round(100 / players);
  return (
    <View style={styles.rates}>
      {LEVELS.map(level => {
        const { played, won, drawn } = tallies[level] ?? { played: 0, won: 0, drawn: 0 };
        const part = (count: number) => (played > 0 ? Math.round((count / played) * 100) : 0);
        const spoken = played > 0 ? `${played} 局贏 ${won}，和 ${drawn}` : '還沒打';
        return (
          <View
            key={level}
            accessible
            accessibilityLabel={`${LEVEL_NAMES[level]}，${spoken}`}
            testID={`rate-${level}`}
            style={styles.row}
          >
            <Text style={styles.level}>{LEVEL_NAMES[level]}</Text>
            <View style={styles.track}>
              <View style={[styles.won, { width: `${part(won)}%` }]} />
              <View style={[styles.drawn, { width: `${part(drawn)}%` }]} />
              <View style={[styles.even, { left: `${even}%` }]} />
            </View>
            <Text style={styles.rate}>{played > 0 ? `贏 ${part(won)}%` : ''}</Text>
          </View>
        );
      })}
      <Text style={styles.note}>{`黑線：跟它一樣強（${even}%）`}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  rates: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  level: { fontSize: 16, color: COLORS.text },
  track: {
    flex: 1,
    height: 22,
    flexDirection: 'row',
    borderRadius: 6,
    backgroundColor: COLORS.surface,
  },
  won: {
    height: 22,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    backgroundColor: COLORS.accent,
  },
  drawn: { height: 22, backgroundColor: COLORS.line },
  even: { position: 'absolute', top: -4, bottom: -4, width: 2, backgroundColor: COLORS.text },
  rate: {
    width: 76,
    fontSize: 17,
    fontWeight: 'bold',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    color: COLORS.text,
  },
  note: { fontSize: 14, color: COLORS.textMuted },
});
