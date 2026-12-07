import { Redirect } from 'expo-router';
import { hasSplashPlayed } from '@/features/splash/splash-state';
import { usePreferencesStore } from '@/stores/preferences-store';

/**
 * Entry route: the brand splash plays once per launch, then onboarding on first run, otherwise Home.
 */
export default function Index() {
  const onboardingCompleted = usePreferencesStore((s) => s.onboardingCompleted);
  if (!hasSplashPlayed()) return <Redirect href="/splash" />;
  return <Redirect href={onboardingCompleted ? '/home' : '/welcome'} />;
}
