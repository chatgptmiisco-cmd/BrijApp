import { useTranslation } from 'react-i18next';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { SevaPreview } from '@/features/seva/SevaPreview';

export default function SevaScreen() {
  const { t } = useTranslation();
  // Preview features exist in development and preview builds only; production keeps the plain "not available" screen.
  if (previewFeaturesEnabled()) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.seva.name')} back />
        <SevaPreview />
      </AppScreen>
    );
  }
  return <ModuleScreen module="seva" back />;
}
