/**
 * RuleCards - How to play, on a few cards to swipe through: one short scene and one line each.
 * Whatever is on none of them stands behind 詳細.
 */

import React, { useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { t } from '../i18n';
import type { GameRules } from '../games/types';
import { useIsLow, useIsVeryLow } from '../ui/gameLayout';
import { useCalmScreen } from '../ui/useCalmScreen';
import { COLORS, MAX_FONT_SCALE, MAX_READING_SCALE, ONE_LINE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { ICON_BUTTON_SIZE, Icon } from './IconButton';

/** The dialog's edges, on both sides */
const EDGES = 80;
const MAX_WIDTH = 340;
/** The part a dialog may fill of what the screen has inside its margins */
const DIALOG_PART = 0.88;
const MARGINS = 40;
/** What the dialog needs besides the picture */
const OTHER_HEIGHT = 315;
/** How much of that grows with the text size */
const TEXT_HEIGHT = 110;
/** The same on a phone that lies on its side, where the buttons stand beside the picture */
const LOW_OTHER_HEIGHT = 125;
const LOW_EDGES = 270;
/** And in a very low window: the margins, the edges, the title and the line below the picture */
const VERY_LOW_OTHER_HEIGHT = 130;
const MIN_HEIGHT = 120;
const MAX_HEIGHT = 236;

/** One of several ways to play a game */
export interface RuleSet {
  /** Two characters */
  name: string;
  rules: GameRules;
}

interface RuleCardsProps {
  title: string;
  /** Several to switch between, the first one shown at first */
  rules: GameRules | RuleSet[];
  /** One step back, for whoever came from a list */
  onBack?: () => void;
  /** What is different in this game, shown above the cards */
  note?: string;
  /** Words on the button that closes it */
  closeLabel?: string;
  onClose: () => void;
}

export const RuleCards: React.FC<RuleCardsProps> = ({
  title,
  rules,
  onBack,
  note,
  closeLabel = t.common.ok,
  onClose,
}) => {
  const sets = Array.isArray(rules) ? rules : [{ name: title, rules }];
  const [chosen, setChosen] = useState(0);
  const { cards, details } = sets[chosen].rules;
  const [page, setPage] = useState(0);
  const [showsDetails, setShowsDetails] = useState(false);
  const pages = useRef<ScrollView>(null);
  const isCalm = useCalmScreen();
  const screen = useWindowDimensions();
  const isLow = useIsLow();
  const isVeryLow = useIsVeryLow();
  const width = Math.min(screen.width - (isLow ? LOW_EDGES : EDGES), MAX_WIDTH);
  const larger = Math.min(screen.fontScale, MAX_READING_SCALE) - 1;
  const other = isLow ? LOW_OTHER_HEIGHT : OTHER_HEIGHT;
  const free = isVeryLow
    ? screen.height - VERY_LOW_OTHER_HEIGHT
    : (screen.height - MARGINS) * DIALOG_PART - other;
  const room = free - TEXT_HEIGHT * larger;
  const height = Math.max(MIN_HEIGHT, Math.min(room, MAX_HEIGHT));

  const goTo = (next: number) => {
    setPage(next);
    pages.current?.scrollTo({ x: next * width, animated: true });
  };
  const followSwipe = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(nativeEvent.contentOffset.x / width);
    if (next >= 0 && next < cards.length) setPage(next);
  };

  return (
    <Dialog
      title={title}
      onBack={onBack}
      aside={
        sets.length > 1 && (
          <View accessibilityRole="radiogroup" style={styles.sets}>
            {sets.map(({ name }, i) => (
              <Pressable
                key={name}
                accessibilityRole="radio"
                accessibilityLabel={name}
                accessibilityState={{ checked: i === chosen }}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => {
                  setChosen(i);
                  setPage(0);
                }}
                style={[styles.set, i === chosen && styles.chosen]}
              >
                <Text
                  {...ONE_LINE}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[styles.setName, i === chosen && styles.chosenName]}
                >
                  {name}
                </Text>
              </Pressable>
            ))}
          </View>
        )
      }
      onClose={onClose}
      footer={
        <>
          {!showsDetails && (
            <View style={styles.steps}>
              <Arrow icon="previous" onPress={page > 0 ? () => goTo(page - 1) : undefined} />
              <View
                accessible
                accessibilityLabel={t.ruleCards.page(page + 1, cards.length)}
                style={styles.dots}
              >
                {cards.map((card, i) => (
                  <View key={card.line} style={[styles.dot, i === page && styles.dotHere]} />
                ))}
              </View>
              <Arrow
                icon="next"
                onPress={page < cards.length - 1 ? () => goTo(page + 1) : undefined}
              />
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setPage(0);
              setShowsDetails(!showsDetails);
            }}
            style={({ pressed }) => [styles.switch, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.switchText}>
              {showsDetails ? t.ruleCards.pictures : t.ruleCards.details}
            </Text>
          </Pressable>
          <Button kind="primary" label={closeLabel} onPress={onClose} />
        </>
      }
    >
      {showsDetails ? (
        <View style={styles.details}>
          {details.map(line => (
            <View key={line} style={styles.detail}>
              <View style={styles.bullet} />
              <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.detailText}>
                {line}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          {note && (
            <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.note}>
              {note}
            </Text>
          )}
          <ScrollView
            key={chosen} // Begins at the first card again
            ref={pages}
            testID="rule-cards"
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={32}
            onScroll={followSwipe}
            style={[styles.pages, { width }]}
          >
            {cards.map(({ line, spoken, Picture }, i) => (
              <View key={line} style={{ width }}>
                <View
                  accessible={!!spoken}
                  accessibilityLabel={spoken}
                  style={[styles.picture, { height }]}
                >
                  <Picture width={width} height={height} isPlaying={i === page && !isCalm} />
                </View>
                <Text {...ONE_LINE} maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.line}>
                  {line}
                </Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </Dialog>
  );
};

/** As wide as the room beside the dots, so that nobody has to aim */
const Arrow: React.FC<{ icon: 'previous' | 'next'; onPress?: () => void }> = ({
  icon,
  onPress,
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={icon === 'next' ? t.ruleCards.next : t.ruleCards.previous}
    accessibilityState={{ disabled: !onPress }}
    disabled={!onPress || undefined}
    onPress={onPress}
    style={({ pressed }) => [
      styles.arrow,
      icon === 'next' && styles.right,
      !onPress && styles.unavailable,
      pressed && styles.pressed,
    ]}
  >
    <Icon name={icon} size={30} />
  </Pressable>
);

const styles = StyleSheet.create({
  sets: { flexDirection: 'row', borderRadius: 10, backgroundColor: COLORS.background },
  set: {
    minWidth: 48,
    minHeight: 34,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  chosen: { backgroundColor: COLORS.accent },
  setName: { fontSize: 15, color: COLORS.text },
  chosenName: { fontWeight: 'bold', color: COLORS.accentText },
  note: { fontSize: 15, textAlign: 'center', color: COLORS.warning },
  pages: { alignSelf: 'center' },
  picture: { alignItems: 'center', justifyContent: 'center' },
  line: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.text,
  },
  steps: { flexDirection: 'row', alignItems: 'center' },
  arrow: {
    flex: 1,
    justifyContent: 'center',
    height: 52,
    paddingHorizontal: 10,
    borderRadius: 26,
  },
  right: { alignItems: 'flex-end' },
  unavailable: { opacity: 0.28 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.line },
  dotHere: { backgroundColor: COLORS.accent },
  switch: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: ICON_BUTTON_SIZE,
    marginVertical: -6,
    paddingHorizontal: 20,
    borderRadius: ICON_BUTTON_SIZE / 2,
  },
  switchText: { fontSize: 16, color: COLORS.accent },
  pressed: { backgroundColor: COLORS.pressed },
  details: { gap: 10 },
  detail: { flexDirection: 'row', gap: 10 },
  bullet: { width: 6, height: 6, marginTop: 9, borderRadius: 3, backgroundColor: COLORS.accent },
  detailText: { flex: 1, fontSize: 16, lineHeight: 24, color: COLORS.text },
});
