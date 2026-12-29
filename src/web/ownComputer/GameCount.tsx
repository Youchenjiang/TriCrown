/**
 * GameCount - How many games to play, typed in
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MOST_GAMES } from '../../store/ownComputer';
import { COLORS } from '../../ui/theme';
import { LIST } from './Select';

export const GameCount: React.FC<{ value: number; onChange: (value: number) => void }> = ({
  value,
  onChange,
}) => {
  /** While it is being typed it may be empty, or too much */
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>打幾局</Text>
      <input
        type="number"
        inputMode="numeric"
        aria-label="打幾局"
        min={1}
        max={MOST_GAMES}
        value={text}
        onChange={event => {
          setText(event.target.value);
          const count = Number(event.target.value);
          if (Number.isInteger(count) && count >= 1 && count <= MOST_GAMES) onChange(count);
        }}
        onBlur={() => {
          const count = Math.round(Number(text)) || value;
          const fitting = Math.min(MOST_GAMES, Math.max(1, count));
          setText(String(fitting));
          onChange(fitting);
        }}
        style={FIELD}
      />
      <Text style={styles.note}>{`最多 ${MOST_GAMES}`}</Text>
    </View>
  );
};

const FIELD = { ...LIST, width: 90, minWidth: 0, fontVariantNumeric: 'tabular-nums' };

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { minWidth: 76, marginRight: 8, fontSize: 16, color: COLORS.textMuted },
  note: { marginLeft: 10, fontSize: 14, color: COLORS.textMuted },
});
