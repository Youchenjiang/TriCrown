/**
 * SettingsScreen - Sound, vibration and pace, and what the app is; what a game is played with is on the setup page
 */

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LANGUAGES, t } from '../i18n';
import { version } from '../../version.json';
import { Button } from '../components/Button';
import { ChoiceRow, onOrOff } from '../components/ChoiceRow';
import { NewsDialog } from '../components/NewsDialog';
import { PrivacyDialog } from '../components/PrivacyDialog';
import { ProjectLinks } from '../components/ProjectLinks';
import { Stone } from '../games/three-reversi/Stone';
import { useGameStore } from '../store/gameStore';
import { DEVICE, hasLanguages, useLanguage } from '../store/language';
import { playSound } from '../ui/sounds';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';

const SIDES = ['green', 'red', 'black'] as const;

export const SettingsScreen: React.FC<{ onHome: () => void }> = ({ onHome }) => {
  const { sounds, setSounds, vibrates, setVibrates, pace, setPace } = useGameStore();
  const { marksSides, setMarksSides } = useGameStore();
  const { choice, choose } = useLanguage();
  const [showNews, setShowNews] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text
        maxFontSizeMultiplier={MAX_READING_SCALE}
        accessibilityRole="header"
        style={styles.title}
      >
        {t.settings.title}
      </Text>
      <ChoiceRow
        label={t.settings.sounds}
        value={sounds ? 'on' : 'off'}
        onChange={value => {
          setSounds(value === 'on');
          if (value === 'on') playSound('move'); // Lets people check how loud it is
        }}
        choices={onOrOff()}
      />
      <ChoiceRow
        label={t.settings.vibration}
        value={vibrates ? 'on' : 'off'}
        onChange={value => setVibrates(value === 'on')}
        choices={onOrOff()}
      />
      <ChoiceRow
        label={t.settings.pace}
        value={pace}
        onChange={setPace}
        choices={[
          { value: 'slow', label: t.settings.slow },
          { value: 'normal', label: t.settings.normal },
          { value: 'fast', label: t.settings.fast },
        ]}
      />
      <ChoiceRow
        label={t.settings.sideMarks}
        value={marksSides ? 'on' : 'off'}
        onChange={value => setMarksSides(value === 'on')}
        choices={onOrOff()}
      />
      <View accessible accessibilityLabel={t.settings.sideMarksSpoken} style={styles.sample}>
        {SIDES.map(color => (
          <Stone key={color} color={color} size={34} />
        ))}
      </View>
      {hasLanguages() && (
        <ChoiceRow
          label={t.settings.language}
          value={choice}
          onChange={choose}
          choices={[
            { value: DEVICE, label: t.settings.deviceLanguage },
            ...Object.entries(LANGUAGES).map(([value, { name }]) => ({ value, label: name })),
          ]}
        />
      )}
      <Button kind="primary" label={t.common.done} onPress={onHome} style={styles.back} />
      <View style={styles.about}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t.settings.seeNews}
          onPress={() => setShowNews(true)}
          style={({ pressed }) => [styles.small, pressed && styles.pressed]}
        >
          <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.smallText}>
            {t.settings.version(version)}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowPrivacy(true)}
          style={({ pressed }) => [styles.small, pressed && styles.pressed]}
        >
          <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.smallText}>
            {t.privacy.title}
          </Text>
        </Pressable>
      </View>
      <ProjectLinks />
      {showNews && <NewsDialog onClose={() => setShowNews(false)} />}
      {showPrivacy && <PrivacyDialog onClose={() => setShowPrivacy(false)} />}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 14,
  },
  title: {
    marginBottom: 10,
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.text,
  },
  /** Under the switch, in line with it */
  sample: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginLeft: 84 },
  back: { marginTop: 10 },
  about: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  small: { padding: 12, borderRadius: 12 },
  pressed: { backgroundColor: COLORS.pressed },
  smallText: { fontSize: 14, color: COLORS.textMuted },
});
