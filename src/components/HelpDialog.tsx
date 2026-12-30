/**
 * HelpDialog - How to play any of the games, from the home screen: a press on one opens its cards,
 * and the arrow on them leads back here
 */

import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { findGame } from '../games';
import type { GameRules } from '../games/types';
import { useBoardGames } from '../store/boardGames';
import { variantAtTable } from '../store/play';
import { DARK_CHESS_RULES } from '../ui/darkChessRules';
import type { HomeGame } from '../ui/games';
import { COLORS, MAX_FONT_SCALE, MAX_READING_SCALE, ONE_LINE } from '../ui/theme';
import { RuleCards, RuleSet } from './RuleCards';

const wordsOf = ({ cards, details }: GameRules) =>
  [...cards.map(({ line }) => line), ...details].join();

/** For three, and for two where that is another game in more than its pictures */
function setsOf(gameId: string, chosenBoard?: string): RuleSet[] {
  const game = findGame(gameId);
  const [three, two] = game
    ? [3, 2].map(count => game.rules(count, variantAtTable(game, chosenBoard)))
    : [DARK_CHESS_RULES['three-kingdoms'], DARK_CHESS_RULES.classic];
  const isForTwo = !game || game.playerCounts.includes(2);
  return [
    { name: t.ruleCards.forThree, rules: three },
    ...(isForTwo && wordsOf(two) !== wordsOf(three)
      ? [{ name: t.ruleCards.forTwo, rules: two }]
      : []),
  ];
}

interface HelpDialogProps {
  games: HomeGame[];
  onClose: () => void;
}

export const HelpDialog: React.FC<HelpDialogProps> = ({ games, onClose }) => {
  const { variants } = useBoardGames();
  const isOnly = games.length === 1;
  const [openId, setOpenId] = useState(isOnly ? games[0].id : null);
  const open = games.find(({ id }) => id === openId);

  if (open) {
    return (
      <RuleCards
        title={open.name}
        rules={setsOf(open.id, variants[open.id])}
        onBack={isOnly ? undefined : () => setOpenId(null)}
        onClose={onClose}
      />
    );
  }
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        {/* Beside the card, a press closes it */}
        <Pressable
          accessibilityLabel={t.common.close}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.card}>
          <Text
            maxFontSizeMultiplier={MAX_READING_SCALE}
            accessibilityRole="header"
            style={styles.title}
          >
            {t.common.howToPlay}
          </Text>
          <View style={styles.games}>
            {games.map(({ id, name, Emblem }) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={t.ruleCards.of(name)}
                onPress={() => setOpenId(id)}
                style={({ pressed }) => [styles.game, pressed && styles.pressed]}
              >
                <View importantForAccessibility="no-hide-descendants">
                  <Emblem size={EMBLEM} />
                </View>
                <Text {...ONE_LINE} maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.name}>
                  {name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const EMBLEM = 66;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    backgroundColor: 'rgba(38, 26, 14, 0.6)',
  },
  card: { width: 300, padding: 14, gap: 12, borderRadius: 16, backgroundColor: COLORS.surface },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: COLORS.text },
  games: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  game: { width: 88, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 14 },
  pressed: { backgroundColor: COLORS.pressed },
  name: { fontSize: 17, fontWeight: 'bold', color: COLORS.text },
});
