import { Redirect } from 'expo-router';
import { hasSplashPlayed } from '@/features/splash/splash-state';
import { useIdentityStore } from '@/stores/identity-store';
import { usePreferencesStore } from '@/stores/preferences-store';

/**
 * Entry route: the brand splash plays once per launch, then onboarding on first run, then Login unless an account is signed in (there is no guest mode).
 */
export default function Index() {
  const onboardingCompleted = usePreferencesStore((s) => s.onboardingCompleted);
  const signedIn = useIdentityStore((s) => s.kind === 'account');
  if (!hasSplashPlayed()) return <Redirect href="/splash" />;
  if (!onboardingCompleted) return <Redirect href="/welcome" />;
  return <Redirect href={signedIn ? '/home' : '/login'} />;
}
