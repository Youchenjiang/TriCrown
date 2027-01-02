/**
 * NewsDialog - What is new in this version, in a few lines
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { getLanguage, t } from '../i18n';
import latest from '../../version.json';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';

/** The languages it was translated into have it in `newsIn` */
const newsNow = (): string[] => {
  const { news, newsIn = {} } = latest as { news: string[]; newsIn?: Record<string, string[]> };
  return newsIn[getLanguage()] ?? news;
};

export const NewsDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Dialog
    title={t.settings.news(latest.version)}
    onClose={onClose}
    footer={<Button kind="primary" label={t.common.ok} onPress={onClose} />}
  >
    {newsNow().map(line => (
      <Text key={line} maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.line}>
        {line}
      </Text>
    ))}
  </Dialog>
);

const styles = StyleSheet.create({
  line: { fontSize: 17, lineHeight: 26, marginBottom: 10, color: COLORS.text },
});
