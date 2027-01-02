/**
 * InvitationDialog - Asks before going into the room of a QR code: anybody can make one
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import { toRoomNumber } from '../net/roomNumber';
import { useOnlineStore } from '../store/onlineStore';
import type { Invitation } from '../ui/useInvitation';
import { COLORS, MAX_FONT_SCALE, MAX_READING_SCALE, ONE_LINE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface InvitationDialogProps {
  invitation: Invitation;
  onJoin: (addresses: string[]) => void;
  onClose: () => void;
}

export const InvitationDialog: React.FC<InvitationDialogProps> = ({
  invitation,
  onJoin,
  onClose,
}) => {
  const isInRoom = useOnlineStore(({ stage, isOver }) => stage !== 'lobby' && !isOver);
  if (invitation === 'unreadable') {
    return (
      <Dialog
        title={t.room.badCode}
        onClose={onClose}
        footer={<Button kind="primary" label={t.common.ok} onPress={onClose} />}
      >
        <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.note}>
          {t.room.typeInstead}
        </Text>
      </Dialog>
    );
  }
  const numbers = [...new Set(invitation.map(toRoomNumber))].join(t.marks.and);
  return (
    <Dialog
      title={t.room.joinThis}
      onClose={onClose}
      footer={
        <>
          <Button kind="primary" label={t.home.join} onPress={() => onJoin(invitation)} />
          <Button label={t.room.cancel} onPress={onClose} />
        </>
      }
    >
      <Text
        {...ONE_LINE}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        accessibilityLabel={t.room.spoken(numbers)}
        style={styles.number}
      >
        {numbers}
      </Text>
      <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.address}>
        {invitation.join('\n')}
      </Text>
      <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.note}>
        {isInRoom ? t.room.leavesThis : t.room.sameWifi}
      </Text>
    </Dialog>
  );
};

const styles = StyleSheet.create({
  number: { fontSize: 64, fontWeight: 'bold', textAlign: 'center', color: COLORS.accent },
  address: { fontSize: 15, textAlign: 'center', color: COLORS.textMuted },
  note: {
    marginTop: 12,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    color: COLORS.text,
  },
});
