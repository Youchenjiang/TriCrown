/**
 * PrivacyDialog - What the app does with people's data, for anyone who has no internet either.
 * public/privacy.html says the same at more length. A change to one has to change the other.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';

export const PrivacyDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Dialog
    title={t.privacy.title}
    onClose={onClose}
    footer={<Button kind="primary" label={t.common.ok} onPress={onClose} />}
  >
    {t.privacy.lines.map(line => (
      <Text key={line} maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.line}>
        {line}
      </Text>
    ))}
  </Dialog>
);

const styles = StyleSheet.create({
  line: { fontSize: 17, lineHeight: 26, marginBottom: 10, color: COLORS.text },
});
