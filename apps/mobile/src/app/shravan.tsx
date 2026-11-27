import { useTranslation } from 'react-i18next';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { ShravanPreview } from '@/features/shravan/ShravanPreview';

export default function ShravanScreen() {
  const { t } = useTranslation();
  // Preview features exist in development and preview builds only; production keeps the plain "not available" screen.
  // Staging and production keep the honest "not available yet" screen until real content exists.
  if (previewFeaturesEnabled()) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.shravan.name')} back />
        <ShravanPreview />
      </AppScreen>
    );
  }
  return <ModuleScreen module="shravan" back />;
}
