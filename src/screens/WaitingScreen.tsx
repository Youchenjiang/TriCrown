/**
 * WaitingScreen - The number of the room on this phone, until everybody is there
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { Button } from '../components/Button';
import { IconButton } from '../components/IconButton';
import { KeepAwake } from '../components/KeepAwake';
import { NetworkHint } from '../components/NetworkHint';
import { QrCode } from '../components/QrCode';
import { RoomSeats } from '../components/RoomSeats';
import { toRoomLink } from '../net/roomLink';
import { toRoomNumber } from '../net/roomNumber';
import { useOnlineStore } from '../store/onlineStore';
import { COLORS, MAX_FONT_SCALE, MAX_READING_SCALE, ONE_LINE } from '../ui/theme';

interface WaitingScreenProps {
  onBack: () => void;
  onRetry: () => void;
}

export const WaitingScreen: React.FC<WaitingScreenProps> = ({ onBack, onRetry }) => {
  const { addresses, problem, problemCode, metOtherVersion } = useOnlineStore();
  const isOpen = addresses.length > 0;
  // One number does for everybody when it happens to be the same
  const numbers = new Set(addresses.map(({ address }) => toRoomNumber(address)));
  const rooms = numbers.size > 1 ? addresses : addresses.slice(0, 1);
  // One picture does for everybody: whoever reads it tries both networks
  const link = toRoomLink(addresses.map(({ address }) => address));
  return (
    <View style={styles.screen}>
      <KeepAwake />
      <View style={styles.header}>
        <IconButton icon="previous" label={t.room.cancel} onPress={onBack} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {isOpen && (
          <View>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.title}>
              {t.room.number}
            </Text>
            <View style={styles.rooms}>
              {rooms.map(({ address, isHotspot }) => {
                const number = toRoomNumber(address);
                const whom = isHotspot ? t.room.forHotspot : t.room.forWifi;
                const isOne = rooms.length === 1;
                return (
                  <View
                    key={address}
                    accessible
                    accessibilityLabel={
                      isOne ? t.room.spoken(number) : whom + t.marks.colon + t.room.spoken(number)
                    }
                    style={!isOne && styles.half}
                  >
                    <Text
                      {...ONE_LINE}
                      maxFontSizeMultiplier={MAX_FONT_SCALE}
                      style={[styles.number, !isOne && styles.smaller]}
                    >
                      {number}
                    </Text>
                    {!isOne && (
                      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.whom}>
                        {whom}
                      </Text>
                    )}
                    {/* For the rare network where the last part is not enough */}
                    <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.address}>
                      {isOne ? addresses.map(own => own.address).join('\n') : address}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
        {problem && (
          <Text
            maxFontSizeMultiplier={MAX_READING_SCALE}
            accessibilityLiveRegion="polite"
            style={styles.problem}
          >
            {t.room.problems[problem]}
          </Text>
        )}
        {problemCode && (
          <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.address}>
            {problemCode}
          </Text>
        )}
        {problem === 'no-wifi' && <NetworkHint />}
        {problem && <Button kind="primary" label={t.room.retry} onPress={onRetry} />}
        {link && (
          <View style={styles.scan}>
            <QrCode text={link} label={t.room.code} size={CODE_SIZE} />
            <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.scanText}>
              {t.room.scan}
            </Text>
          </View>
        )}
        {isOpen && <RoomSeats />}
        {isOpen && metOtherVersion && (
          <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.note}>
            {t.room.problems.version}
          </Text>
        )}
      </ScrollView>
    </View>
  );
};

/** Large enough to be read across a table */
const CODE_SIZE = 190;

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: { flexDirection: 'row', paddingHorizontal: 10, paddingTop: 6 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    // Level with the middle of the whole screen, header included
    paddingBottom: 50,
    gap: 20,
  },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: COLORS.text },
  number: {
    fontSize: 72,
    lineHeight: 84,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.accent,
  },
  rooms: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  half: { flex: 1 },
  smaller: { fontSize: 56, lineHeight: 66 },
  whom: { fontSize: 16, textAlign: 'center', color: COLORS.text },
  address: { fontSize: 15, textAlign: 'center', color: COLORS.textMuted },
  scan: { gap: 8 },
  scanText: { fontSize: 16, textAlign: 'center', color: COLORS.text },
  note: { fontSize: 18, textAlign: 'center', color: COLORS.text },
  problem: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', color: COLORS.warning },
});
