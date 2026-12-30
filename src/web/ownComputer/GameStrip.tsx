/**
 * GameStrip - Every game so far with who won it, to choose the one on the board
 */

import React, { useEffect, useRef } from 'react';
import { t } from '../../i18n';
import { COLORS } from '../../ui/theme';
import { FONT } from './Select';
import type { Outcome } from './course';

interface GameStripProps {
  outcomes: Outcome[];
  names: string[];
  shown: number;
  onShow: (number: number) => void;
}

export const GameStrip: React.FC<GameStripProps> = ({ outcomes, names, shown, onShow }) => {
  const strip = useRef<HTMLDivElement>(null);
  const isThere = shown < outcomes.length;
  useEffect(() => {
    const chip = strip.current?.children[shown] as HTMLElement | undefined;
    if (!chip || !strip.current) return;
    // Only sideways: the page itself stays where it is
    strip.current.scrollLeft = chip.offsetLeft - (strip.current.clientWidth - chip.offsetWidth) / 2;
  }, [shown, isThere]);
  return (
    <div ref={strip} role="group" aria-label={t.ownComputer.chooseGame} style={STRIP}>
      {outcomes.map((outcome, number) => (
        <Chip
          key={number}
          number={number}
          word={typeof outcome === 'number' ? names[outcome] : t.ownComputer[outcome]}
          isWon={typeof outcome === 'number'}
          isShown={number === shown}
          onShow={onShow}
        />
      ))}
    </div>
  );
};

interface ChipProps {
  number: number;
  word: string;
  isWon: boolean;
  isShown: boolean;
  onShow: (number: number) => void;
}

/** There may be a thousand, and only one or two change at a time */
const Chip = React.memo(function Chip({ number, word, isWon, isShown, onShow }: ChipProps) {
  return (
    <button
      type="button"
      aria-label={t.ownComputer.numbered(number + 1, isWon ? t.ownComputer.winner(word) : word)}
      aria-pressed={isShown}
      onClick={() => onShow(number)}
      style={isShown ? SHOWN : CHIP}
    >
      <b style={NUMBER}>{number + 1}</b>
      <span style={isShown ? undefined : WORD}>{word}</span>
    </button>
  );
});

const STRIP: React.CSSProperties = {
  // The chips measure where they are from here
  position: 'relative',
  display: 'flex',
  gap: 6,
  // Always there with a mouse: were it to come with the first games too many, the page would jump
  overflowX: 'scroll',
  paddingBottom: 6,
  scrollbarWidth: 'thin',
};
const CHIP: React.CSSProperties = {
  flex: '0 0 auto',
  minWidth: 52,
  height: 48,
  padding: '0 6px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  border: 'none',
  borderRadius: 10,
  backgroundColor: COLORS.surface,
  color: COLORS.text,
  fontFamily: FONT,
  fontSize: 13,
  cursor: 'pointer',
  // A thousand of them, of which a few can be seen
  contentVisibility: 'auto',
  containIntrinsicSize: '52px 48px',
} as React.CSSProperties;
const SHOWN = { ...CHIP, backgroundColor: COLORS.accent, color: COLORS.accentText };
const NUMBER = { fontSize: 17, fontVariantNumeric: 'tabular-nums' };
const WORD = { color: COLORS.textMuted };
