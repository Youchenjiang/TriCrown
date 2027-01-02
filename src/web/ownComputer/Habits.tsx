/**
 * Habits - A slider for each habit of a computer
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import {
  Character,
  MOST,
  Trait,
  balance,
  nameTrait,
  pointsOf,
  traitsOf,
} from '../../bots/character';
import { COLORS } from '../../ui/theme';

interface HabitsProps {
  gameId: string;
  character?: Character;
  onTurn: (trait: Trait, value: number) => void;
}

export const Habits: React.FC<HabitsProps> = ({ gameId, character: kept, onTurn }) => {
  const character = balance(gameId, kept);
  return (
    <View style={styles.habits}>
      {traitsOf(gameId).map(trait => {
        const value = character[trait]!;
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
              onChange={event => onTurn(trait, Number(event.target.value))}
              style={SLIDER}
            />
            <Text style={styles.value}>{value}</Text>
          </View>
        );
      })}
      <Text style={styles.note}>{t.ownComputer.points(pointsOf(gameId))}</Text>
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
  note: { fontSize: 14, color: COLORS.textMuted },
  value: {
    width: 24,
    fontSize: 17,
    fontWeight: 'bold',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    color: COLORS.text,
  },
});
