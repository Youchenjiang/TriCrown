/**
 * What the phone is set to
 */

import { I18nManager } from 'react-native';

/** Android gives its language; elsewhere the engine knows one */
export const deviceLanguages = (): string[] => [
  I18nManager.getConstants().localeIdentifier ?? Intl.DateTimeFormat().resolvedOptions().locale,
];
