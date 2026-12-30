/**
 * SeatDialog - Who sits here? One press answers and closes it
 */

import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { Seat } from '../store/seats';
import { COLORS, MAX_FONT_SCALE, ONE_LINE } from '../ui/theme';
import { Icon } from './IconButton';
import { seatIcon, seatName, spokenSeatName } from './SeatView';

/** At the table an empty seat asks for somebody; here it is what sends them away */
const describeChoice = (seat: Seat) =>
  seat === 'empty'
    ? { icon: 'minus' as const, name: t.seats.nobody, spoken: t.seats.nobody }
    : { icon: seatIcon(seat), name: seatName(seat), spoken: spokenSeatName(seat) };

interface SeatDialogProps<S extends Seat> {
  seat: S;
  choices: S[];
  onChoose: (seat: S) => void;
  onClose: () => void;
}

export function SeatDialog<S extends Seat>({
  seat,
  choices,
  onChoose,
  onClose,
}: SeatDialogProps<S>): React.ReactElement {
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        {/* Beside the card, a press closes it and nothing changes */}
        <Pressable
          accessibilityLabel={t.common.close}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View accessibilityRole="radiogroup" accessibilityLabel={t.seats.who} style={styles.card}>
          {choices.map(choice => {
            const isChosen = choice === seat;
            const { icon, name, spoken } = describeChoice(choice);
            const color = isChosen ? COLORS.accentText : COLORS.accent;
            return (
              <Pressable
                key={choice}
                accessibilityRole="radio"
                accessibilityLabel={spoken}
                accessibilityState={{ checked: isChosen }}
                onPress={() => onChoose(choice)}
                style={({ pressed }) => [
                  styles.choice,
                  isChosen && styles.chosen,
                  pressed && styles.pressed,
                ]}
              >
                <Icon name={icon} size={36} color={color} />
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
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    backgroundColor: 'rgba(38, 26, 14, 0.6)',
  },
  card: {
    // Three in a row, then the rest
    width: 300,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    padding: 12,
    gap: 8,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
  },
  choice: {
    width: 86,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    backgroundColor: COLORS.background,
  },
  chosen: { backgroundColor: COLORS.accent },
  pressed: { opacity: 0.6 },
  name: { fontSize: 16, fontWeight: 'bold', color: COLORS.text },
  chosenName: { color: COLORS.accentText },
});
