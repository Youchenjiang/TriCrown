/**
 * Zustand store: the language of the app, which is that of the phone until somebody chooses one
 */

import { create } from 'zustand';
import { LANGUAGES, pickLanguage, setLanguage } from '../i18n';
import { deviceLanguages } from '../ui/deviceLanguages';
import { recall, remember } from './storage';

const KEY = '@dark-chess:language';

/** Follows the phone, or the browser */
export const DEVICE = 'device';

const isKnown = (choice: string) => Object.keys(LANGUAGES).includes(choice);

/** Everything that is drawn from now on is in this one */
function speak(choice: string): string {
  const language = isKnown(choice) ? choice : pickLanguage(deviceLanguages());
  setLanguage(language);
  return language;
}

interface LanguageState {
  /** One of the languages, or DEVICE */
  choice: string;
  /** The one that is shown */
  language: string;
  choose: (choice: string) => void;
  /** What was chosen before, if the app still has it */
  restore: () => Promise<void>;
}

export const useLanguage = create<LanguageState>(set => ({
  choice: DEVICE,
  language: speak(DEVICE),
  choose: choice => {
    set({ choice, language: speak(choice) });
    remember(KEY, choice === DEVICE ? null : choice);
  },
  restore: async () => {
    const kept = await recall(KEY);
    if (kept !== null && isKnown(kept)) set({ choice: kept, language: speak(kept) });
  },
}));

/** There is something to choose only once there are two */
export const hasLanguages = (): boolean => Object.keys(LANGUAGES).length > 1;
