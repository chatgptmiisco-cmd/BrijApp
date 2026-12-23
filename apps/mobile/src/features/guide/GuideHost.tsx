import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { guideEnabled } from '@/core/config/feature-flags';
import { useIdentityStore } from '@/stores/identity-store';
import { usePreferencesStore } from '@/stores/preferences-store';
import { GuideOverlay } from './GuideOverlay';
import { useGuideStore } from './guide-store';

/**
 * Everything the guide system needs at the app root, in one place: it loads saved progress, starts the walk-through the person asked
 * for on the welcome screens (once they reach Home), and mounts the spotlight and What's New. With the rollout flag off it renders nothing.
 */
export function GuideHost() {
  if (!guideEnabled()) return null;
  return <Host />;
}

function Host() {
  const hydrated = useGuideStore((s) => s.hydrated);
  const pending = useGuideStore((s) => s.state.pendingBasics);
  const active = useGuideStore((s) => s.active);
  const onboarded = usePreferencesStore((s) => s.onboardingCompleted);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  const pathname = usePathname();

  useEffect(() => {
    void useGuideStore.getState().hydrate();
  }, []);

  useEffect(() => {
    if (!hydrated || !pending || !onboarded || !signedIn || active || pathname !== '/home') return undefined;
    const timer = setTimeout(() => {
      useGuideStore.getState().clearPendingBasics();
      useGuideStore.getState().start('basics', { restart: true });
    }, 1400);
    return () => clearTimeout(timer);
  }, [hydrated, pending, onboarded, signedIn, active, pathname]);

  return (
    <>
      <GuideOverlay />
    </>
  );
}
