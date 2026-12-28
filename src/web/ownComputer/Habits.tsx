/**
 * Habits - A slider for each habit of a computer
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MOST, USUAL, nameTrait, traitsOf } from '../../bots/character';
import { useOwnComputer } from '../../store/ownComputer';
import { COLORS } from '../../ui/theme';

export const Habits: React.FC<{ gameId: string }> = ({ gameId }) => {
  const { characters, setTrait } = useOwnComputer();
  return (
    <View style={styles.habits}>
      {traitsOf(gameId).map(trait => {
        const value = characters[gameId]?.[trait] ?? USUAL;
        const name = nameTrait(gameId, trait);
        return (
          <View key={trait} style={styles.row}>
            <Text style={styles.name}>{name}</Text>
            <input
              type="range"
              aria-label={name}
              min={0}
              max={MOST}
              value={value}
              onChange={event => setTrait(gameId, trait, Number(event.target.value))}
              style={SLIDER}
            />
            <Text style={styles.value}>{value}</Text>
          </View>
        );
      })}
    </View>
  );
};

const SLIDER = {
  flex: 1,
  minWidth: 0,
  height: 44,
  margin: 0,
  accentColor: COLORS.accent,
  cursor: 'pointer',
};

const styles = StyleSheet.create({
  habits: { paddingVertical: 4, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { width: 84, fontSize: 16, color: COLORS.text },
  value: {
    width: 24,
    fontSize: 17,
    fontWeight: 'bold',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    color: COLORS.text,
  },
});
