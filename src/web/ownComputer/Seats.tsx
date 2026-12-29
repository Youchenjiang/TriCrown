/**
 * Seats - Who sits at each place of the table
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Sitter } from '../../store/ownComputer';
import { COLORS } from '../../ui/theme';
import { LIST } from './Select';
import { SITTER_NAMES, nameSitters } from './sitters';

const SITTERS = Object.keys(SITTER_NAMES) as Sitter[];

interface SeatsProps {
  label: string;
  sitters: Sitter[];
  onChange: (place: number, sitter: Sitter) => void;
}

export const Seats: React.FC<SeatsProps> = ({ label, sitters, onChange }) => {
  const names = nameSitters(sitters);
  return (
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
                {choice === 'own' && sitter === 'own' ? names[place] : SITTER_NAMES[choice]}
              </option>
            ))}
          </select>
        ))}
      </View>
    </View>
  );
};

/** Three beside each other on the smallest phone: the arrow of the browser would take too much */
const ARROW = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 5"><path d="M1 1l3 3 3-3" fill="none" stroke="${COLORS.textMuted}" stroke-width="1.4"/></svg>`
)}")`;
const SEAT: React.CSSProperties = {
  ...LIST,
  flex: 1,
  minWidth: 0,
  padding: '0 11px 0 2px',
  appearance: 'none',
  textAlign: 'center',
  textAlignLast: 'center',
  background: `${COLORS.surface} ${ARROW} no-repeat right 4px center / 8px 5px`,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  // As wide as beside the other choices
  label: { minWidth: 76, marginRight: 8, fontSize: 16, color: COLORS.textMuted },
  seats: { flex: 1, flexDirection: 'row', gap: 6 },
});
