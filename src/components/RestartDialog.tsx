/**
 * RestartDialog - Asked before a new game replaces an unfinished one
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface RestartDialogProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export const RestartDialog: React.FC<RestartDialogProps> = ({ onConfirm, onCancel }) => (
  <Dialog
    title={t.restart.title}
    onClose={onCancel}
    footer={
      <>
        <Button kind="primary" label={t.restart.confirm} onPress={onConfirm} />
        <Button label={t.restart.cancel} onPress={onCancel} />
      </>
    }
  >
    <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.text}>
      {t.restart.text}
    </Text>
  </Dialog>
);

const styles = StyleSheet.create({
  text: { fontSize: 16, lineHeight: 24, textAlign: 'center', color: COLORS.text },
});
