/// <reference lib="dom" />
/**
 * FreeToTurn for browsers. They turn every page by themselves, but the page asks people to hold the
 * phone upright (public/index.html): while this is shown it does not. On its side a phone is low,
 * and the browser's own bars take a quarter of that. A page may only hide them after a tap, so the
 * first one on the board does.
 */

import React, { useEffect, useLayoutEffect } from 'react';

/** Some browsers refuse; the board then takes what is left */
const ignore = () => {};
const BOARD = '[data-testid="board-area"]';

export const FreeToTurn: React.FC<{ isSideways: boolean }> = ({ isSideways }) => {
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.dataset.turns = '';
    return () => {
      delete page.dataset.turns;
    };
  }, []);
  useEffect(() => {
    const page = document.documentElement;
    // Not on a computer, where a low window is what somebody chose; and not on iPhones, which cannot
    if (!isSideways || !page.requestFullscreen) return;
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    let isLeft = false;
    const showBars = () => {
      if (document.fullscreenElement === page) document.exitFullscreen().catch(ignore);
    };
    // Once: whoever brings the bars back wants them
    const hideBars = ({ target }: Event) => {
      if (!(target instanceof Element) || !target.closest(BOARD)) return;
      window.removeEventListener('pointerup', hideBars, true);
      if (document.fullscreenElement) return;
      page
        .requestFullscreen({ navigationUI: 'hide' })
        .then(() => isLeft && showBars())
        .catch(ignore);
    };
    window.addEventListener('pointerup', hideBars, true);
    return () => {
      isLeft = true;
      window.removeEventListener('pointerup', hideBars, true);
      showBars();
    };
  }, [isSideways]);
  return null;
};
