import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LanguageCards } from '@/features/onboarding/LanguageCards';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { usePreferencesStore } from '@/stores/preferences-store';

/** Step 2: language. Choosing applies immediately so the rest of onboarding is in that language. */
export default function LanguageStep() {
  const router = useRouter();
  const { t } = useTranslation();
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  return (
    <OnboardingFrame
      step={2}
      title={t('onboarding.languageTitle')}
      subtitle={t('onboarding.languageSubtitle')}
      ctaLabel={t('common.continue')}
      onCta={() => router.push('/intro')}
    >
      <LanguageCards value={language} onChange={setLanguage} />
    </OnboardingFrame>
  );
}
