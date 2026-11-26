import * as Haptics from 'expo-haptics';
import { usePreferencesStore } from '@/stores/preferences-store';

/**
 * Haptic feedback that always honours the user's "Touch feedback" setting and never throws
 * (unsupported devices simply do nothing). Never force vibration the user switched off.
 */
function allowed(): boolean {
  return usePreferencesStore.getState().hapticsEnabled;
}

export const haptic = {
  /** Selection change, tab switch, toggle. */
  selection(): void {
    if (allowed()) void Haptics.selectionAsync().catch(() => undefined);
  },
  /** Light confirmation tap. */
  light(): void {
    if (allowed())
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
  success(): void {
    if (allowed()) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    }
  },
};
