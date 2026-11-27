import { useTranslation } from 'react-i18next';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { envResult } from '@/core/config/env';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { ShravanPreview } from '@/features/shravan/ShravanPreview';

export default function ShravanScreen() {
  const { t } = useTranslation();
  // The audio engine preview (a test tone, not narration) exists only in development builds.
  // Staging and production keep the honest "not available yet" screen until real content exists.
  if (envResult.ok && envResult.env.appEnv === 'dev') {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.shravan.name')} back />
        <ShravanPreview />
      </AppScreen>
    );
  }
  return <ModuleScreen module="shravan" back />;
}
