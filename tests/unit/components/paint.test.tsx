/** The green of the painted pieces: a fresh one, or a pale one along with the marks */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { Marble } from '../../../src/games/three-checkers/Marble';
import { SizePicture } from '../../../src/games/three-checkers/SizePicture';
import { Stone } from '../../../src/games/three-reversi/Stone';
import { SideMarksContext } from '../../../src/ui/sideMarks';
import { PALE_GREEN, PIECE_PAINT } from '../../../src/ui/theme';

const PIECES = {
  Marble: <Marble color="green" size={40} />,
  Stone: <Stone color="green" size={40} />,
  SizePicture: <SizePicture board="small" size={80} />,
};

/** How bright a colour is, as the contrast between two of them counts it */
const brightness = (hex: string) =>
  [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0.05);

it.each(Object.entries(PIECES))('should be on %s, and pale with the marks', (_, piece) => {
  const paints = (isMarked: boolean) => {
    const { root, unmount } = render(
      <SideMarksContext.Provider value={isMarked}>{piece}</SideMarksContext.Provider>
    );
    const all = [root, ...root.findAll(() => true)].map(
      ({ props }) => StyleSheet.flatten(props.style)?.backgroundColor
    );
    unmount();
    return [PIECE_PAINT.green.face, PALE_GREEN.face].map(face => all.includes(face));
  };
  expect(paints(false)).toEqual([true, false]);
  expect(paints(true)).toEqual([false, true]);
});

it('should differ from red in brightness too for whoever needs it', () => {
  expect(brightness(PALE_GREEN.face) / brightness(PIECE_PAINT.red.face)).toBeGreaterThan(2);
});
