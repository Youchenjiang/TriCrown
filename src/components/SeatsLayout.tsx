/**
 * SeatsLayout - The table of a game: the person at the near side, the others across from them
 */

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import type { Animal, AnyLevel } from '../games/types';
import { canPlayOnline } from '../store/onlineStore';
import { ALL_LEVELS, LEVELS, OwnSeat, Seat, needsRoom } from '../store/seats';
import { COLORS, MAX_FONT_SCALE, SHORT_SCREEN, WIDE_SCREEN } from '../ui/theme';
import { ICON_BUTTON_SIZE, IconButton } from './IconButton';
import { SeatDialog } from './SeatDialog';
import { SEAT_WIDTH, SeatView } from './SeatView';

/** A computer for whoever only wants to watch */
const ownChoices = (levels: AnyLevel[]): OwnSeat[] => ['you', ...levels];
const otherChoices = (levels: AnyLevel[], canBeEmpty: boolean): Seat[] => [
  ...levels,
  'friend',
  ...(canPlayOnline ? (['guest'] as const) : []),
  ...(canBeEmpty ? (['empty'] as const) : []),
];

/** Other phones change sides by chance, with every game */
const canSwap = (others: Seat[]) =>
  others[0] !== others[1] && !others.includes('empty') && !needsRoom(others);

interface SeatsLayoutProps {
  title: string;
  own: OwnSeat;
  onOwnChange: (own: OwnSeat) => void;
  /** The seats to the left and right of the person */
  others: Seat[];
  /** Who sits there when it is a strong computer: the near seat and the two others */
  animals?: Animal[];
  /** Whether two can play it */
  canBeEmpty: boolean;
  /** Whether there is a computer above the hard one */
  hasMaster?: boolean;
  onChange: (index: number, seat: Seat) => void;
  onSwap: () => void;
  onHome: () => void;
  /** A word in the corner, for what few people need */
  corner?: { text: string; spoken: string; onPress: () => void };
  /** Buttons at the bottom */
  children: React.ReactNode;
}

export const SeatsLayout: React.FC<SeatsLayoutProps> = ({
  title,
  own,
  onOwnChange,
  others,
  animals = [],
  canBeEmpty,
  hasMaster = false,
  onChange,
  onSwap,
  onHome,
  corner,
  children,
}) => {
  const { width, height } = useWindowDimensions();
  const isShort = height < SHORT_SCREEN;
  const isWide = width >= WIDE_SCREEN && !isShort;
  const levels = hasMaster ? ALL_LEVELS : LEVELS;
  /** Seat being changed */
  const [openSeat, setOpenSeat] = useState<number | 'own' | null>(null);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="previous" label={t.common.menu} onPress={onHome} />
        {corner && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={corner.spoken}
            onPress={corner.onPress}
            style={({ pressed }) => [styles.corner, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.cornerText}>
              {corner.text}
            </Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          isShort && styles.shortContent,
          isWide && styles.wideContent,
        ]}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          accessibilityRole="header"
          style={[styles.title, isShort && styles.shortTitle]}
        >
          {title}
        </Text>
        <View style={styles.around}>
          <View style={styles.table} />
          {others.map((seat, index) => (
            <View
              key={index}
              testID={`seat-${index}`}
              style={index === 0 ? styles.left : styles.right}
            >
              <SeatView
                seat={seat}
                animal={animals[index + 1]}
                place={index === 0 ? t.seats.left : t.seats.right}
                onPress={() => setOpenSeat(index)}
              />
            </View>
          ))}
          {canSwap(others) && (
            <View style={styles.swap}>
              <IconButton icon="swap" label={t.seats.swap} onPress={onSwap} />
            </View>
          )}
          <View testID="seat-own" style={styles.near}>
            <SeatView
              seat={own}
              animal={animals[0]}
              place={t.seats.own}
              onPress={() => setOpenSeat('own')}
            />
          </View>
        </View>
        <View style={styles.buttons}>{children}</View>
      </ScrollView>

      {openSeat === 'own' && (
        <SeatDialog
          seat={own}
          choices={ownChoices(levels)}
          onChoose={seat => {
            onOwnChange(seat);
            setOpenSeat(null);
          }}
          onClose={() => setOpenSeat(null)}
        />
      )}
      {openSeat !== null && openSeat !== 'own' && (
        <SeatDialog
          seat={others[openSeat]}
          choices={otherChoices(levels, canBeEmpty && others[1 - openSeat] !== 'empty')}
          onChoose={seat => {
            onChange(openSeat, seat);
            setOpenSeat(null);
          }}
          onClose={() => setOpenSeat(null)}
        />
      )}
    </View>
  );
};

/** The table with its seats; fits a 320 dp wide phone, and the names beside it stay clear of it */
const WIDTH = 304;
const TABLE = 122;

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 6,
  },
  corner: {
    minHeight: ICON_BUTTON_SIZE,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  cornerText: { fontSize: 16, color: COLORS.accent },
  pressed: { backgroundColor: COLORS.pressed },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 24,
    paddingBottom: 48,
    gap: 12,
  },
  /** The buttons stay near the seats, where the mouse is */
  wideContent: { justifyContent: 'center', gap: 44 },
  shortContent: { paddingTop: 0, paddingBottom: 20 },
  title: { fontSize: 38, fontWeight: 'bold', color: COLORS.text },
  shortTitle: { fontSize: 30 },
  around: { width: WIDTH, height: 312 },
  table: {
    position: 'absolute',
    left: (WIDTH - TABLE) / 2,
    top: 57,
    width: TABLE,
    height: TABLE,
    borderRadius: TABLE / 2,
    borderWidth: 5,
    borderColor: COLORS.boardLine,
    backgroundColor: COLORS.board,
    opacity: 0.5,
  },
  left: { position: 'absolute', left: 0, top: 0 },
  right: { position: 'absolute', right: 0, top: 0 },
  /** On the far side of the table, between the two */
  swap: { position: 'absolute', left: (WIDTH - ICON_BUTTON_SIZE) / 2, top: 8 },
  near: { position: 'absolute', left: (WIDTH - SEAT_WIDTH) / 2, top: 200 },
  buttons: { alignSelf: 'stretch', marginHorizontal: 28, gap: 10 },
});
