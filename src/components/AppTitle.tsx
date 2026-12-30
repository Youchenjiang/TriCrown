/**
 * AppTitle - The app's name as a drawn title. The tower of three pieces stands for 三.
 */

import React from 'react';
import { Image, ImageSourcePropType, useWindowDimensions } from 'react-native';
import { FIRST_LANGUAGE, getLanguage, t } from '../i18n';
import { sharpPicture } from '../ui/sharpPicture';
import { SHORT_SCREEN, WIDE_SCREEN } from '../ui/theme';

/** By language. The ones without a title of their own get the first, which is a drawing. */
const TITLES: Record<string, ImageSourcePropType> = {
  [FIRST_LANGUAGE]: require('../../assets/title/title-zh.png'),
};
/** Size it is drawn at */
const WIDTH = 280;
const HEIGHT = 93;

export const AppTitle: React.FC = () => {
  const screen = useWindowDimensions();
  const isShort = screen.height < SHORT_SCREEN;
  const widest = isShort ? 200 : screen.width >= WIDE_SCREEN ? WIDTH * 1.5 : WIDTH;
  const width = Math.min(widest, screen.width * 0.78);
  return (
    <Image
      source={sharpPicture(TITLES[getLanguage()] ?? TITLES[FIRST_LANGUAGE], width)}
      accessible
      accessibilityRole="header"
      accessibilityLabel={t.common.appName}
      resizeMode="contain"
      fadeDuration={0}
      style={{ width, height: (width * HEIGHT) / WIDTH, alignSelf: 'center' }}
    />
  );
};
