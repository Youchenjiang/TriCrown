/**
 * RoomCodeDialog - The QR code of the room, large, for the camera of whoever wants to come in
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { QrCode } from './QrCode';

/** As large as it gets on a phone that is 320 dp wide */
const SIZE = 236;

export const RoomCodeDialog: React.FC<{ link: string; onClose: () => void }> = ({
  link,
  onClose,
}) => (
  <Dialog
    title={t.room.scan}
    onClose={onClose}
    footer={<Button kind="primary" label={t.common.ok} onPress={onClose} />}
  >
    <QrCode text={link} label={t.room.code} size={SIZE} />
    <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.note}>
      {t.room.sameWifi}
    </Text>
  </Dialog>
);

const styles = StyleSheet.create({
  note: { marginTop: 8, fontSize: 16, textAlign: 'center', color: COLORS.textMuted },
});
