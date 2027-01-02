/// <reference lib="dom" />
/**
 * The page around the app says what language it is in, and one thing that stands in the page
 * itself: that a phone lying on its side has to be turned (public/index.html)
 */

import { t } from '../i18n';
import { useLanguage } from '../store/language';

function speak(language: string): void {
  document.documentElement.lang = language;
  document.title = t.common.appName;
  const turn = document.getElementById('turn');
  if (turn) turn.textContent = t.home.turnPhone;
}

export function installPageLanguage(): void {
  speak(useLanguage.getState().language);
  useLanguage.subscribe(({ language }, before) => {
    if (language !== before.language) speak(language);
  });
}
