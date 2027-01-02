/**
 * GamePicker - The games of the home screen in one row
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { GAMES } from '../../ui/games';
import { COLORS, MAX_FONT_SCALE, ONE_LINE } from '../../ui/theme';

const EMBLEM = 40;

export const GamePicker: React.FC<{ value: string; onChange: (id: string) => void }> = ({
  value,
  onChange,
}) => (
  <View accessibilityRole="radiogroup" accessibilityLabel={t.ownComputer.game} style={styles.row}>
    {GAMES.map(({ id, name, Emblem }) => {
      const isChosen = id === value;
      return (
        <Pressable
          key={id}
          accessibilityRole="radio"
          accessibilityLabel={name}
          accessibilityState={{ checked: isChosen }}
          onPress={() => onChange(id)}
          style={({ pressed }) => [
            styles.game,
            isChosen && styles.chosen,
            pressed && styles.pressed,
          ]}
        >
          <Emblem size={EMBLEM} />
          <Text
            {...ONE_LINE}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.name, isChosen && styles.chosenName]}
          >
            {name}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  game: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    gap: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chosen: { borderColor: COLORS.accent, backgroundColor: COLORS.surface },
  pressed: { backgroundColor: COLORS.pressed },
  name: { fontSize: 14, color: COLORS.textMuted },
  chosenName: { fontWeight: 'bold', color: COLORS.text },
});
