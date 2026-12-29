/**
 * Marks on the pieces for people who cannot tell the colours apart: a pattern or a shape per side.
 * Off unless asked for in the settings, because everybody else looks for a meaning in them.
 */

import { createContext, useContext } from 'react';
import type { FactionColor } from '../core/types';
import { PALE_GREEN, PIECE_PAINT, Paint } from './theme';

export const SideMarksContext = createContext(false);
export const useSideMarks = (): boolean => useContext(SideMarksContext);

const EASY_PAINT = { ...PIECE_PAINT, green: PALE_GREEN };
/** The paint of all sides: with the marks comes a green that is easier to tell from red */
export const usePiecePaint = (): Record<FactionColor, Paint> =>
  useSideMarks() ? EASY_PAINT : PIECE_PAINT;
