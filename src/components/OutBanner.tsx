/**
 * OutBanner - Says that no person is left in the game, before the computers play it to its end
 */

import React from 'react';
import { Text } from 'react-native';
import { MAX_FONT_SCALE } from '../ui/theme';
import { Banner, bannerTitle } from './Banner';

/** The move that did it is seen first */
const DELAY_MS = 900;
const SHOWN_MS = 1600;

export const OutBanner: React.FC<{ title: string; onDone: () => void }> = ({ title, onDone }) => (
  <Banner testID="out-banner" delayMs={DELAY_MS} shownMs={SHOWN_MS} onDone={onDone}>
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={bannerTitle}>
      {title}
    </Text>
  </Banner>
);
