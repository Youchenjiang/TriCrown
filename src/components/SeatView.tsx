/**
 * SeatView - Somebody at the table: a round picture with a word under it
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import type { Animal, AnyLevel } from '../games/types';
import { isAnimalLevel } from '../store/animals';
import { Seat, isComputer } from '../store/seats';
import { COLORS, MAX_FONT_SCALE, ONE_LINE } from '../ui/theme';
import { AnimalPicture } from './AnimalPicture';
import { Icon, IconName } from './IconButton';

export function seatName(seat: Seat): string {
  if (isComputer(seat)) return t.levels[seat];
  return seat === 'you' ? t.players.you : t.seats[seat];
}
/** Read out without the picture */
export const spokenSeatName = (seat: Seat): string =>
  isComputer(seat) ? t.seats.computer(seatName(seat)) : seatName(seat);

/** One for each level, so that everybody sees how strong a computer is */
export const BOT_ICONS: Record<AnyLevel, IconName> = {
  easy: 'botEasy',
  normal: 'botNormal',
  hard: 'botHard',
  master: 'botMaster',
};
const OTHER_ICONS = { you: 'person', friend: 'person', guest: 'phone', empty: 'plus' } as const;
export const seatIcon = (seat: Seat): IconName =>
  isComputer(seat) ? BOT_ICONS[seat] : OTHER_ICONS[seat];

interface SeatViewProps {
  seat: Seat;
  /** Who it is when it is a strong computer, in games that have animals */
  animal?: Animal;
  /** Where it is, read out before who sits there */
  place?: string;
  /** Left out for a seat that cannot change */
  onPress?: () => void;
}

export const SeatView: React.FC<SeatViewProps> = ({ seat, animal, place = '', onPress }) => {
  const isOwn = seat === 'you';
  const isEmpty = seat === 'empty';
  const who = animal && isAnimalLevel(seat) ? { animal, level: seat } : null;
  const name = who ? t.animals[who.animal][who.level] : seatName(seat);
  const spoken = [spokenSeatName(seat), ...(who ? [name] : [])].join(t.marks.comma);
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${place}${spoken}`}
      disabled={!onPress || undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.seat, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.circle,
          isOwn && styles.own,
          isEmpty && styles.empty,
          who?.level === 'master' && styles.master,
        ]}
      >
        {who ? (
          <AnimalPicture {...who} size={who.level === 'master' ? MASTER : 58} />
        ) : (
          <Icon
            name={seatIcon(seat)}
            size={isEmpty ? 28 : 42}
            color={isOwn ? COLORS.accentText : isEmpty ? COLORS.textMuted : COLORS.accent}
          />
        )}
      </View>
      <View style={styles.label}>
        <Text {...ONE_LINE} maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.name}>
          {name}
        </Text>
        {onPress && <Icon name="down" size={14} />}
      </View>
    </Pressable>
  );
};

export const SEAT_WIDTH = 92;
const CIRCLE = 76;
/** The picture of a master has a rim of its own */
const MASTER = 80;

const styles = StyleSheet.create({
  seat: { alignItems: 'center', width: SEAT_WIDTH, gap: 6 },
  pressed: { opacity: 0.6 },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: CIRCLE / 2,
    borderWidth: 2,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  own: { borderColor: COLORS.accent, backgroundColor: COLORS.accent },
  empty: { borderStyle: 'dashed', borderColor: COLORS.textMuted, backgroundColor: 'transparent' },
  master: { borderWidth: 0, backgroundColor: 'transparent' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  name: { flexShrink: 1, fontSize: 16, fontWeight: 'bold', color: COLORS.text },
});
