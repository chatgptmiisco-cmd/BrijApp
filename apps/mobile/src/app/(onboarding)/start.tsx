import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Art } from '@/components/art/Art';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { usePreferencesStore } from '@/stores/preferences-store';

/**
 * Step 4 — continue as guest. Phone sign-in arrives in Phase 03; until then there is intentionally
 * NO sign-in button (no controls that imply a service that does not exist).
 */
export default function StartStep() {
  const router = useRouter();
  const { t } = useTranslation();
  const completeOnboarding = usePreferencesStore((s) => s.completeOnboarding);
  return (
    <OnboardingFrame
      step={4}
      title={t('onboarding.startTitle')}
      subtitle={t('onboarding.startBody')}
      illustration={<Art name="lotus" width={96} />}
      ctaLabel={t('onboarding.guestCta')}
      onCta={() => {
        completeOnboarding();
        router.replace('/home');
      }}
    >
      {null}
    </OnboardingFrame>
  );
}
