/**
 * Seats - Who sits at each place of the table
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Sitter } from '../../bots/sandbox/messages';
import { COLORS } from '../../ui/theme';
import { LIST } from './Select';
import { SITTER_NAMES } from './sitters';

const SITTERS = Object.keys(SITTER_NAMES) as Sitter[];

interface SeatsProps {
  label: string;
  sitters: Sitter[];
  onChange: (place: number, sitter: Sitter) => void;
}

export const Seats: React.FC<SeatsProps> = ({ label, sitters, onChange }) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.seats}>
      {sitters.map((sitter, place) => (
        <select
          key={place}
          aria-label={`${label}${place + 1}`}
          value={sitter}
          onChange={event => onChange(place, event.target.value as Sitter)}
          style={SEAT}
        >
          {SITTERS.map(choice => (
            <option key={choice} value={choice}>
              {SITTER_NAMES[choice]}
            </option>
          ))}
        </select>
      ))}
    </View>
  </View>
);

const SEAT = { ...LIST, flex: 1, minWidth: 0, padding: '0 6px' };

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  // As wide as beside the other choices
  label: { minWidth: 76, marginRight: 8, fontSize: 16, color: COLORS.textMuted },
  seats: { flex: 1, flexDirection: 'row', gap: 6 },
});
