/**
 * ResultRows - How the game went for each player and, from the second one on, how often each has
 * won and lost
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { FactionColor } from '../core/types';
import type { Animal } from '../games/types';
import { Player, isComputer } from '../store/seats';
import { Tally, countGames } from '../store/scoreStore';
import { describeShortTally, describeTally, factionName } from '../ui/labels';
import { COLORS, FACTION_INK, MAX_READING_SCALE, ONE_LINE } from '../ui/theme';
import { ComputerIcon } from './ComputerIcon';

export interface ResultRow {
  color?: FactionColor | null;
  name: string;
  seat: Player;
  /** Who a strong computer was */
  animal?: Animal;
  /** Such as 剩 8 */
  text: string;
}

interface ResultRowsProps {
  rows: ResultRow[];
  /** In the same order, this game included */
  tallies: Tally[] | null;
  /** On small screens the score takes the place of the rest */
  isShort: boolean;
}

export const ResultRows: React.FC<ResultRowsProps> = ({ rows, tallies, isShort }) => {
  const isScored = countGames(tallies) > 1;
  return (
    <>
      {rows.map(({ color, name, seat, animal, text }, player) => {
        const describe = isShort ? describeShortTally : describeTally;
        const score = isScored ? describe(tallies![player]) : '';
        const stat = (
          <Text
            maxFontSizeMultiplier={MAX_READING_SCALE}
            numberOfLines={1}
            style={isScored ? styles.small : styles.stat}
          >
            {text}
          </Text>
        );
        return (
          <View key={player} style={[styles.row, isScored && styles.high]}>
            <Text
              maxFontSizeMultiplier={MAX_READING_SCALE}
              style={[styles.side, color && { color: FACTION_INK[color] }]}
            >
              {color ? factionName(color) : ''}
            </Text>
            <View style={styles.who}>
              <View style={styles.named}>
                {isComputer(seat) && <ComputerIcon level={seat} animal={animal} size={18} />}
                <Text
                  maxFontSizeMultiplier={MAX_READING_SCALE}
                  numberOfLines={1}
                  style={styles.name}
                >
                  {name}
                </Text>
              </View>
              {isScored && !isShort && stat}
            </View>
            {isScored ? (
              <Text
                {...ONE_LINE}
                testID={`score-${player}`}
                maxFontSizeMultiplier={MAX_READING_SCALE}
                style={[styles.score, isShort && styles.shortScore]}
              >
                {score}
              </Text>
            ) : (
              stat
            )}
          </View>
        );
      })}
    </>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  high: { paddingVertical: 6 },
  side: { minWidth: 48, fontSize: 17, fontWeight: 'bold', color: COLORS.text },
  who: { flex: 1, marginHorizontal: 4 },
  named: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flexShrink: 1, fontSize: 16, color: COLORS.text },
  stat: { fontSize: 15, color: COLORS.text },
  small: { fontSize: 13, color: COLORS.textMuted },
  score: { flexShrink: 1, fontSize: 18, fontWeight: 'bold', color: COLORS.text },
  shortScore: { fontSize: 15 },
});
