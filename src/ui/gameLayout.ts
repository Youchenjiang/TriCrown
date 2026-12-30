/**
 * Layout of a screen with a board: the board gets whatever the rows above it leave, or on a phone
 * that lies on its side, whatever the columns beside it leave
 */

import { useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { MAX_CONTENT_WIDTH } from './theme';

const SIDE_PADDING = 10;
/** Everything except the board; only used until the real space has been measured */
const ESTIMATED_CHROME = 170;
/** Height of a row of icons, or width of a column */
const HEADER_HEIGHT = 44;
/** Cards and words beside the board */
const SIDE_WIDTH = 116;
const SIDE_GAP = 8;
/** A window lower than this and wider than high: a phone that lies on its side */
const LOW_WINDOW = 560;
/** Lower than any phone's whole screen: a browser still shows its bars above the page */
const VERY_LOW = 345;

/** Whether the window is a phone's that was turned */
export function useIsLow(): boolean {
  const { width, height } = useWindowDimensions();
  return width > height && height < LOW_WINDOW;
}

/** Whether everything beside the board has to be smaller, too */
export function useIsVeryLow(): boolean {
  const { height } = useWindowDimensions();
  return useIsLow() && isVeryLow(height);
}
export const isVeryLow = (height: number): boolean => height < VERY_LOW;

/** Space for the board, and the handler that measures it */
export function useBoardArea(isSideways = false) {
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const estimated = isSideways
    ? { width: window.width - HEADER_HEIGHT - SIDE_WIDTH - SIDE_GAP * 4, height: window.height }
    : {
        width: Math.min(window.width, MAX_CONTENT_WIDTH) - SIDE_PADDING * 2,
        height: window.height - ESTIMATED_CHROME,
      };
  return {
    area: measured ?? estimated,
    /** A board drawn before that would jump; browsers measure before they draw */
    isMeasured: measured !== null || Platform.OS === 'web',
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setMeasured({ width: layout.width, height: layout.height }),
  };
}

export const gameStyles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: SIDE_PADDING,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 5,
  },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: HEADER_HEIGHT },
  /** Everybody's cards and the line below them */
  side: { gap: 5 },
  spacer: { flex: 1 },
  unseen: { opacity: 0 },
  boardArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

/**
 * On top of those for a phone that lies on its side: icons on the left, cards on the right. The
 * board in between takes the whole height. Nothing changes places in the tree, so that a board
 * goes on with what it is doing while the phone is turned.
 */
export const sidewaysStyles = StyleSheet.create({
  screen: {
    flexDirection: 'row-reverse',
    maxWidth: '100%',
    paddingHorizontal: 0,
    paddingLeft: HEADER_HEIGHT + SIDE_GAP * 2,
    paddingRight: SIDE_GAP,
    paddingTop: 0,
    paddingBottom: 0,
    gap: SIDE_GAP,
  },
  header: {
    position: 'absolute',
    left: SIDE_GAP,
    top: 4,
    bottom: 4,
    width: HEADER_HEIGHT,
    flexDirection: 'column',
  },
  side: { width: SIDE_WIDTH, paddingVertical: 6 },
  lowSide: { paddingVertical: 2 },
});
