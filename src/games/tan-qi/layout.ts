/**
 * Where the arena stands on the screen, and which way round. One looks down on it at an angle, so
 * what lies on the ground is as wide as it is, but less high.
 */

import { Platform, ViewStyle } from 'react-native';
import { isVeryLow } from '../../ui/gameLayout';
import { ARENA } from './engine';
import type { Spot } from './physics';
import { SIZE, UNITS, ownerOf } from './units';

/** In a browser a pull would otherwise scroll or reload the page */
export const NO_SCROLLING = Platform.OS === 'web' ? ({ touchAction: 'none' } as ViewStyle) : null;

/** Height of a circle on the ground, as a part of its width */
export const TILT = 0.7;
/** Width of the bank around the sand, in units */
export const BANK = 66;
/** Of the largest figure, above and below the spot it stands on, in units */
export const TALLEST = 275;
/** As far as a piece can be pulled, in dp: about as far as a thumb goes */
const LONGEST_PULL = 118;
/**
 * What is left of that on a low board, so that the arena can be larger. The room for it also keeps
 * the arena from lying at the very bottom.
 */
const SHORTEST_PULL = 95;
const LARGEST_ARENA = 300;
/** Part of the free height above the arena; below there has to be room to pull */
const ABOVE = 0.42;
/** Where a finger holds a figure, as a part of the largest one's height */
export const GRIP = 0.35;

export interface Layout {
  /** dp for one unit */
  unit: number;
  /** Middle of the arena, in dp from the top left corner of the board */
  middle: Spot;
  /** dp for a full pull, along the ground */
  fullPull: number;
  /** To the screen */
  toScreen: (spot: Spot) => Spot;
  /** Turns only a direction along the ground: to how the viewer sees it, and back */
  turn: (way: Spot) => Spot;
  turnBack: (way: Spot) => Spot;
}

function layoutOf(unit: number, middle: Spot, fullPull: number, angle: number): Layout {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const turn = ([x, y]: Spot): Spot => [x * cos - y * sin, x * sin + y * cos];
  return {
    unit,
    middle,
    fullPull,
    turn,
    turnBack: ([x, y]) => [x * cos + y * sin, -x * sin + y * cos],
    toScreen: spot => {
      const [x, y] = turn(spot);
      return [middle[0] + x * unit, middle[1] + y * unit * TILT];
    },
  };
}

/** The whole arena, with the viewer's own pieces at the bottom */
export function layoutFor(
  width: number,
  height: number,
  playerCount: number,
  viewer: number
): Layout {
  // Room for whoever breaks on the bank
  const whole = ARENA + BANK + 24;
  // Room for the largest figure at the far edge, and for a full pull from the near one
  const above = ARENA * TILT + TALLEST;
  const below = ARENA * TILT - TALLEST * GRIP;
  const radius = Math.min(
    width / 2,
    ((height - SHORTEST_PULL * TILT) * whole) / (above + below),
    LARGEST_ARENA
  );
  const unit = radius / whole;
  const free = height - radius * 2 * TILT;
  const middle = Math.max(above * unit, radius * TILT + free * ABOVE);
  const room = (height - middle - below * unit) / TILT;
  return layoutOf(
    unit,
    [width / 2, middle],
    Math.min(LONGEST_PULL, radius * 0.7, room),
    (-2 * Math.PI * viewer) / playerCount
  );
}

/** Below the sand while the pieces are chosen: a row with the kinds, and one with buttons */
const BUTTONS = 50;
export const GAP = 8;
const MOST_TRAY = 104;
const WIDEST_TRAY = 440;
/** Beside it when the phone is turned: the kinds and the buttons in one column */
const COLUMN = 116;
const LOW_BUTTONS = 42;
/** Wider where it is very low, so that the buttons fit beside each other and leave their height */
const WIDE_COLUMN = 156;
export const COLUMN_EDGE = 6;
/** Between two kinds, in dp */
export const TRAY_GAP = 5;

export interface Split {
  sandWidth: number;
  sandHeight: number;
  /** All the kinds together */
  trayWidth: number;
  trayHeight: number;
  /** One kind */
  kindHeight: number;
  buttonHeight: number;
  /** Whether the buttons stand one below the other */
  areButtonsStacked: boolean;
}
export function splitForChoosing(width: number, height: number, isSideways: boolean): Split {
  if (isSideways) {
    const areButtonsStacked = !isVeryLow(height);
    const column = areButtonsStacked ? COLUMN : WIDE_COLUMN;
    const trayHeight = height - COLUMN_EDGE * 2 - (LOW_BUTTONS + GAP) * (areButtonsStacked ? 2 : 1);
    return {
      sandWidth: width - column - GAP,
      sandHeight: height,
      trayWidth: column,
      trayHeight,
      kindHeight: (trayHeight - TRAY_GAP * (UNITS.length - 1)) / UNITS.length,
      buttonHeight: LOW_BUTTONS,
      areButtonsStacked,
    };
  }
  const tray = Math.min(MOST_TRAY, height * 0.24);
  return {
    sandWidth: width,
    sandHeight: height - tray - BUTTONS - GAP * 2,
    trayWidth: Math.min(width, WIDEST_TRAY),
    trayHeight: tray,
    kindHeight: tray,
    buttonHeight: BUTTONS,
    areButtonsStacked: false,
  };
}

/** Closer to the own part of it, for putting pieces in place */
export function layoutOfOwnPart(width: number, height: number): Layout {
  // From the heads of the front row down to the bank, and as wide as the back row with some sand
  const unit = Math.min(width / 1090, height / (TALLEST + (ARENA + BANK - 330) * TILT), 0.46);
  return layoutOf(unit, [width / 2, height - (ARENA + BANK) * TILT * unit], 0, 0);
}

/** What to do with the whole arena, around the middle of the board, to see only the own part */
export function zoomToOwnPart(
  width: number,
  height: number,
  isSideways: boolean,
  { unit, middle }: Layout
) {
  const { sandWidth, sandHeight } = splitForChoosing(width, height, isSideways);
  const own = layoutOfOwnPart(sandWidth, sandHeight);
  const scale = own.unit / unit;
  return {
    scale,
    translateX: own.middle[0] - width / 2 - scale * (middle[0] - width / 2),
    translateY: own.middle[1] - height / 2 - scale * (middle[1] - height / 2),
  };
}

/** Everybody looks to the middle: whoever is on the right looks the other way */
export const isFacingLeft = (piece: number, viewer: number, playerCount: number): boolean =>
  (ownerOf(piece) - viewer + playerCount) % playerCount === playerCount - 1 &&
  playerCount * SIZE > piece;
