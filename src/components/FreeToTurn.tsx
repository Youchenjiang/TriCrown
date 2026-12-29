/**
 * FreeToTurn - While this is shown, the screen turns with the phone, as far as its owner lets apps
 * do so. On its side a phone is low, so its bars go away; a swipe from the edge brings them back.
 */

import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';

/** Some devices refuse; the game can be played either way */
const ignore = () => {};

export const FreeToTurn: React.FC<{ isSideways: boolean }> = ({ isSideways }) => {
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(ignore);
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(ignore);
    };
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android' || !isSideways) return;
    NavigationBar.setBehaviorAsync('overlay-swipe').catch(ignore);
    NavigationBar.setVisibilityAsync('hidden').catch(ignore);
    return () => {
      NavigationBar.setVisibilityAsync('visible').catch(ignore);
    };
  }, [isSideways]);
  return isSideways ? <StatusBar style="dark" hidden /> : null;
};
