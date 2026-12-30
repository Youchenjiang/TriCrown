/**
 * ProjectLinks - Where the game lives outside of it, opened in the browser. Only the web version
 * points to the Android one: whoever has the app needs no other, and stores do not allow it.
 */

import React from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';

const PROJECT_URL = 'https://github.com/Youchenjiang/TriCrown';
const GITHUB = { id: 'github', label: () => 'GitHub', url: PROJECT_URL };
// All of them, newest first: GitHub knows no latest one while they are marked as previews
const ANDROID = {
  id: 'android',
  label: () => t.settings.android,
  url: `${PROJECT_URL}/releases`,
};

/** On the web a real link, which the keyboard and a long press know too */
const opening = (url: string) =>
  Platform.OS === 'web'
    ? { href: url, hrefAttrs: { target: '_blank', rel: 'noopener' } }
    : {
        onPress: () =>
          Linking.openURL(url).catch(error => console.warn('Could not open', url, error)),
      };

export const ProjectLinks: React.FC = () => (
  <View style={styles.row}>
    {(Platform.OS === 'web' ? [ANDROID, GITHUB] : [GITHUB]).map(({ id, label, url }) => (
      <Pressable
        key={id}
        accessibilityRole="link"
        accessibilityHint={t.settings.opensBrowser}
        {...opening(url)}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      >
        <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.text}>
          {label()}
        </Text>
      </Pressable>
    ))}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: -14 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12 },
  pressed: { backgroundColor: COLORS.pressed },
  text: { fontSize: 14, lineHeight: 20, textDecorationLine: 'underline', color: COLORS.textMuted },
});
