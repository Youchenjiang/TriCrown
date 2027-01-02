/**
 * QrCode - A text for the camera of another phone
 */

import React, { useMemo } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { toQrCode } from '../ui/qrCode';

interface QrCodeProps {
  text: string;
  /** Read out in its place */
  label: string;
  /** About how wide it is, with the light edge that cameras need */
  size: number;
}

/** In squares, on each side */
const EDGE = 4;

/** Dark squares that touch in a row, as where they begin and how many there are */
const runsIn = (row: boolean[]) =>
  [
    ...row
      .map(dark => (dark ? '1' : '0'))
      .join('')
      .matchAll(/1+/g),
  ].map(run => ({ from: run.index!, count: run[0].length }));

export const QrCode: React.FC<QrCodeProps> = ({ text, label, size }) => {
  const rows = useMemo(() => toQrCode(text)?.map(runsIn), [text]);
  if (!rows) return null;
  // Whole pixels, or thin light lines would run through it
  const square = PixelRatio.roundToNearestPixel(size / (rows.length + 2 * EDGE));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.code, { padding: square * EDGE }]}
    >
      {rows.map((runs, i) => (
        <View key={i} style={{ width: square * rows.length, height: square }}>
          {runs.map(({ from, count }) => (
            <View
              key={from}
              style={[styles.dark, { left: from * square, width: count * square, height: square }]}
            />
          ))}
        </View>
      ))}
    </View>
  );
};

// Black on white whatever the app looks like: that is what every camera can read
const styles = StyleSheet.create({
  code: { alignSelf: 'center', borderRadius: 12, backgroundColor: '#FFFFFF' },
  dark: { position: 'absolute', top: 0, backgroundColor: '#000000' },
});
