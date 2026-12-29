/**
 * WinRates - How often each of them won, next to what it would be if all were equal
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../ui/theme';
import type { Outcome } from './course';

interface WinRatesProps {
  outcomes: Outcome[];
  /** Games there are to be */
  total: number;
  names: string[];
}

export const WinRates: React.FC<WinRatesProps> = ({ outcomes, total, names }) => {
  const count = (outcome: Outcome) => outcomes.filter(other => other === outcome).length;
  const played = outcomes.length - count('playing') - count('stopped');
  const draws = count('draw');
  const even = Math.round(100 / names.length);
  return (
    <View style={styles.rates}>
      <Text accessibilityLiveRegion="polite" style={styles.count}>
        {`打完 ${played}／${total} 局${draws > 0 ? `，和 ${draws} 局` : ''}`}
      </Text>
      {names.map((name, place) => {
        const won = count(place);
        const rate = played > 0 ? Math.round((won / played) * 100) : 0;
        return (
          <View
            key={place}
            accessible
            accessibilityLabel={`${name}，贏 ${won} 局，${rate}%`}
            testID={`rate-${place}`}
            style={styles.row}
          >
            <Text style={styles.name}>{name}</Text>
            <View style={styles.track}>
              <View style={[styles.won, { width: `${rate}%` }]} />
              <View style={[styles.even, { left: `${even}%` }]} />
            </View>
            <Text style={styles.rate}>{`贏 ${rate}%`}</Text>
          </View>
        );
      })}
      <Text style={styles.note}>{`黑線：大家一樣強（${even}%）`}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  rates: { gap: 12 },
  count: {
    fontSize: 17,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
    color: COLORS.text,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { width: 48, fontSize: 16, color: COLORS.text },
  track: { flex: 1, height: 22, borderRadius: 6, backgroundColor: COLORS.surface },
  won: { height: 22, borderRadius: 6, backgroundColor: COLORS.accent },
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
