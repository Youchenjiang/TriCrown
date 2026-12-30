/**
 * WaitingScreen - The number of the room on this phone, until everybody is there
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { Button } from '../components/Button';
import { IconButton } from '../components/IconButton';
import { KeepAwake } from '../components/KeepAwake';
import { RoomSeats } from '../components/RoomSeats';
import { toRoomNumber } from '../net/roomNumber';
import { useOnlineStore } from '../store/onlineStore';
import { COLORS, MAX_FONT_SCALE, MAX_READING_SCALE, ONE_LINE } from '../ui/theme';

interface WaitingScreenProps {
  onBack: () => void;
  onRetry: () => void;
}

export const WaitingScreen: React.FC<WaitingScreenProps> = ({ onBack, onRetry }) => {
  const { address, problem, problemCode, metOtherVersion } = useOnlineStore();
  return (
    <View style={styles.screen}>
      <KeepAwake />
      <View style={styles.header}>
        <IconButton icon="previous" label={t.room.cancel} onPress={onBack} />
      </View>
      <View style={styles.content}>
        {address && (
          <View accessible accessibilityLabel={t.room.spoken(toRoomNumber(address))}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.title}>
              {t.room.number}
            </Text>
            <Text {...ONE_LINE} maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.number}>
              {toRoomNumber(address)}
            </Text>
            {/* For the rare Wi-Fi where the last part is not enough */}
            <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.address}>
              {address}
            </Text>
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
        {problem && <Button kind="primary" label={t.room.retry} onPress={onRetry} />}
        {address && <RoomSeats />}
        {address && metOtherVersion && (
          <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.note}>
            {t.room.problems.version}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: { flexDirection: 'row', paddingHorizontal: 10, paddingTop: 6 },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    // Level with the middle of the whole screen, header included
    paddingBottom: 80,
    gap: 24,
  },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: COLORS.text },
  number: { fontSize: 96, fontWeight: 'bold', textAlign: 'center', color: COLORS.accent },
  address: { fontSize: 15, textAlign: 'center', color: COLORS.textMuted },
  note: { fontSize: 18, textAlign: 'center', color: COLORS.text },
  problem: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', color: COLORS.warning },
});
