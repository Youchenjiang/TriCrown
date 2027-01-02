/**
 * PlayerCards - Everybody's side and the one number that matters. Only whoever plays now is
 * filled in; a card with more behind it has an arrow.
 */

import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import type { FactionColor } from '../core/types';
import type { Animal } from '../games/types';
import { isAnimalLevel } from '../store/animals';
import { Player, isComputer } from '../store/seats';
import type { Tally } from '../store/scoreStore';
import { useIsVeryLow } from '../ui/gameLayout';
import { describeTally, factionName } from '../ui/labels';
import { COLORS, FACTION_INK, MAX_FONT_SCALE, ONE_LINE } from '../ui/theme';
import { ComputerIcon } from './ComputerIcon';
import { Icon } from './IconButton';

export interface PlayerCardItem {
  /** Null while the side is not decided */
  color: FactionColor | null;
  name: string;
  /** Such as 剩 8 */
  text: string;
  /** The same for screen readers, when there is more to say */
  spoken?: string;
  /** Who a strong computer is */
  animal?: Animal;
  isTurn: boolean;
  isOut: boolean;
  /** Games won and lost before this one, from the second in a row on */
  tally?: Tally;
  /** Said beside the number while it counts */
  leads?: boolean;
  /** What a press shows, for screen readers, and the press itself */
  hint?: string;
  onPress?: () => void;
}

/** Heights at normal text size: fixed, so that no word that appears moves the board */
const NAME_ROW = 25;
const COUNT_ROW = 21;
/** The same beside the board of a very low window */
const LOW_NAME_ROW = 22;
const LOW_COUNT_ROW = 18;
/** Below this width the picture of a computer stands for the word too */
const NARROW_SCREEN = 375;
/** What a number, the name of an animal and the games won need next to each other */
const FULL_ROW = 114;
/** Beside the cards of a strip, and between two of them */
const MARGINS = 20;
const GAP = 6;
const CROWN = require('../../assets/endings/crown.png');

interface PlayerCardsProps {
  players: PlayerCardItem[];
  /** Who plays: a computer shows its level */
  seats: Player[];
  /** One below the other, beside the board */
  isColumn?: boolean;
}

export const PlayerCards: React.FC<PlayerCardsProps> = ({ players, seats, isColumn = false }) => {
  const screen = useWindowDimensions();
  const isNarrow = !isColumn && screen.width < NARROW_SCREEN;
  const scale = Math.min(screen.fontScale, MAX_FONT_SCALE);
  const share = (screen.width - MARGINS - GAP * (players.length - 1)) / players.length;
  // Where not all of it fits, nobody's games won: they are shown before and after every game
  const hasTallies = isColumn || share >= FULL_ROW * scale || !players.some(({ animal }) => animal);
  const isSmall = useIsVeryLow() && isColumn;
  const nameRow = Math.round((isSmall ? LOW_NAME_ROW : NAME_ROW) * scale);
  const countRow = Math.round((isSmall ? LOW_COUNT_ROW : COUNT_ROW) * scale);
  const height = nameRow + countRow + (isSmall ? 4 : 8);
  return (
    <View style={[styles.strip, isColumn && styles.column]}>
      {players.map((player, index) => {
        const { color, name, text, spoken, animal, isTurn, isOut, tally, leads, hint, onPress } =
          player;
        const seat = seats[index];
        const habit = animal && isAnimalLevel(seat) && t.animals[animal][seat];
        const ink = color ? FACTION_INK[color] : COLORS.textMuted;
        const side = color ? factionName(color) : t.sides.undecided;
        return (
          <Pressable
            key={index}
            testID={`player-${index}`}
            accessible
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityLabel={[
              side,
              name,
              habit || '',
              isOut ? t.play.out : (spoken ?? text),
              tally && describeTally(tally),
            ]
              .filter(part => part?.trim())
              .join(t.marks.comma)}
            accessibilityHint={onPress && hint}
            accessibilityState={{ selected: isTurn }}
            disabled={!onPress}
            onPress={onPress}
            style={({ pressed }) => [
              styles.card,
              !isColumn && styles.share,
              { height },
              pressed && styles.pressed,
              isTurn && { backgroundColor: ink },
              isOut && styles.out,
            ]}
          >
            <View style={[styles.row, { height: nameRow }]}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                {...ONE_LINE}
                style={[styles.side, { color: ink }, isTurn && styles.onInk]}
              >
                {side}
              </Text>
              {isComputer(seat) && (
                <ComputerIcon
                  level={seat}
                  animal={animal}
                  size={15}
                  color={isTurn ? '#FFFFFF' : COLORS.accent}
                />
              )}
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                {...ONE_LINE}
                style={[styles.name, isTurn && styles.onInk]}
              >
                {isNarrow && isComputer(seat) ? name.replace(t.players.computer, '').trim() : name}
              </Text>
            </View>
            {(isOut || !!text.trim() || leads || tally || onPress) && (
              <View style={[styles.row, { height: countRow }]}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  {...ONE_LINE}
                  style={[styles.left, isTurn && styles.onInk]}
                >
                  {isOut ? t.play.out : text}
                </Text>
                {habit && !isOut && (
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    {...ONE_LINE}
                    style={[styles.name, styles.habit, isTurn && styles.onInk]}
                  >
                    {habit}
                  </Text>
                )}
                {leads && (
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE}
                    {...ONE_LINE}
                    style={[styles.leads, isTurn && styles.onInk]}
                  >
                    {t.play.leads}
                  </Text>
                )}
                {tally && hasTallies && !leads && (
                  <View style={styles.wins}>
                    <Image source={CROWN} fadeDuration={0} style={styles.crown} />
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      {...ONE_LINE}
                      style={[styles.left, isTurn && styles.onInk]}
                    >
                      {tally.wins}
                    </Text>
                  </View>
                )}
                {onPress && (
                  // There is more to see behind the card
                  <Icon name="next" size={14} color={isTurn ? '#FFFFFF' : COLORS.textMuted} />
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: GAP },
  column: { flexDirection: 'column', gap: 2 },
  share: { flex: 1 },
  card: {
    alignItems: 'center',
    paddingHorizontal: 4,
    justifyContent: 'center',
    borderRadius: 10,
  },
  pressed: { backgroundColor: COLORS.pressed },
  out: { opacity: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  side: { fontSize: 17, fontWeight: 'bold' },
  name: { flexShrink: 1, fontSize: 12.5, color: COLORS.text },
  left: { fontSize: 14, color: COLORS.text },
  habit: { marginLeft: 3, fontWeight: 'bold', color: COLORS.accent },
  leads: { flexShrink: 1, fontSize: 12.5, color: COLORS.warning, fontWeight: 'bold' },
  wins: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 4 },
  crown: { width: 16, height: 11 },
  onInk: { color: '#FFFFFF' },
});
