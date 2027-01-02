/**
 * NetworkHint - What to do where there is no Wi-Fi: one phone's hotspot is enough
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { phoneNetwork } from '../net/phoneNetwork';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';

/** People turn the Wi-Fi on from above the app, which does not tell it */
const LOOK_MS = 3000;

/** Whether this phone is on a Wi-Fi or shares a hotspot. True until it is known not to. */
export function useHasNetwork(): boolean {
  const [hasNetwork, setHasNetwork] = useState(true);
  useEffect(() => {
    let isGone = false;
    const look = async () => {
      const own = await phoneNetwork?.ownAddresses().catch(() => null);
      if (!isGone && own) setHasNetwork(own.length > 0);
    };
    look();
    const timer = setInterval(look, LOOK_MS);
    return () => {
      isGone = true;
      clearInterval(timer);
    };
  }, []);
  return hasNetwork;
}

export const NetworkHint: React.FC = () => (
  <View style={styles.hint}>
    <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.title}>
      {t.room.noWifiHere}
    </Text>
    <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.text}>
      {t.room.useHotspot}
    </Text>
    <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.text}>
      {t.room.noData}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  hint: {
    paddingVertical: 14,
    // The longest line still fits on a phone that is 320 dp wide
    paddingHorizontal: 10,
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  title: { fontSize: 18, fontWeight: 'bold', textAlign: 'center', color: COLORS.text },
  text: { fontSize: 16, lineHeight: 24, textAlign: 'center', color: COLORS.text },
});
