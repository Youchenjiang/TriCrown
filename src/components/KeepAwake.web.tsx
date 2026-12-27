/**
 * KeepAwake for browsers. Not every browser can keep the screen on, and one may refuse to, for
 * example on low battery: then the screen goes dark as usual.
 */

import { useEffect } from 'react';

interface Lock {
  release: () => Promise<void>;
}
type LockingNavigator = Navigator & { wakeLock?: { request: (kind: 'screen') => Promise<Lock> } };

export const KeepAwake = () => {
  useEffect(() => {
    let isShown = true;
    let lock: Lock | null = null;
    const letGo = () => {
      lock?.release().catch(() => {});
      lock = null;
    };
    const ask = async () => {
      // The browser takes it away while something else is looked at
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await (navigator as LockingNavigator).wakeLock?.request('screen');
        letGo();
        lock = next ?? null;
        if (!isShown) letGo();
      } catch {
        // Nothing to be done about it
      }
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      isShown = false;
      document.removeEventListener('visibilitychange', ask);
      letGo();
    };
  }, []);
  return null;
};
