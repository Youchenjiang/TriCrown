/**
 * RoundBanner - Which game in a row this is and how everybody stands, for a moment at its start.
 * Nobody has to wait for it: presses go through to the board.
 */

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import type { Play } from '../store/play';
import { Player, isComputer } from '../store/seats';
import { Tally, countGames } from '../store/scoreStore';
import { describeTally } from '../ui/labels';
import { COLORS, MAX_FONT_SCALE } from '../ui/theme';
import { Banner, bannerTitle } from './Banner';
import { ComputerIcon } from './ComputerIcon';

const SHOWN_MS = 2400;

interface RoundBannerProps {
  names: string[];
  seats: Player[];
  characters?: Play['characters'];
  tallies: Tally[];
  /** Seen; it does not come back when the board was covered in between */
  onDone: () => void;
}

export const RoundBanner: React.FC<RoundBannerProps> = props => {
  // What was true at the start
  const [{ names, seats, characters = [], tallies, onDone }] = useState(props);
  return (
    <Banner testID="round-banner" shownMs={SHOWN_MS} onDone={onDone}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[bannerTitle, styles.round]}>
        {t.play.round(countGames(tallies) + 1)}
      </Text>
      {names.map((name, player) => {
        const seat = seats[player];
        return (
          <View key={name} style={styles.row}>
            <View style={styles.who}>
              {isComputer(seat) && (
                <ComputerIcon
                  level={seat}
                  animal={characters[player]?.animal}
                  size={19}
                  color={COLORS.accentText}
                />
              )}
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.name}>
                {name}
              </Text>
            </View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.score}>
              {describeTally(tallies[player])}
            </Text>
          </View>
        );
      })}
    </Banner>
  );
};

const styles = StyleSheet.create({
  round: { marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 20 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { fontSize: 17, color: COLORS.accentText },
  score: { fontSize: 17, fontWeight: 'bold', color: COLORS.accentText },
});
