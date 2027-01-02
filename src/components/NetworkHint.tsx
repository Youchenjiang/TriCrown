/**
 * NetworkHint - What to do where there is no Wi-Fi: one phone's hotspot is enough
 */

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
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
  <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.hint}>
    {t.room.useHotspot}
  </Text>
);

const styles = StyleSheet.create({
  hint: { fontSize: 16, lineHeight: 24, textAlign: 'center', color: COLORS.textMuted },
});
