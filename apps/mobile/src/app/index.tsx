import { Redirect } from 'expo-router';
import { usePreferencesStore } from '@/stores/preferences-store';

/** Entry route: send the user to onboarding on first run, otherwise straight to Home. */
export default function Index() {
  const onboardingCompleted = usePreferencesStore((s) => s.onboardingCompleted);
  return <Redirect href={onboardingCompleted ? '/home' : '/welcome'} />;
}
