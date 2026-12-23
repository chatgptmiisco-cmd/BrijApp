import { useEffect } from 'react';
import { AppState } from 'react-native';
import { iconFollow } from './follow-runtime';

/**
 * Mounted once at the root. Applies "Follow Brij" at launch and whenever the app returns to the foreground; it does nothing
 * (and makes no network call) unless the person turned Follow on in Settings > Appearance > App icon. No timers, no background work.
 */
export function AppIconBridge() {
  useEffect(() => {
    void iconFollow.sync('launch');
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void iconFollow.sync('foreground');
    });
    return () => sub.remove();
  }, []);
  return null;
}
