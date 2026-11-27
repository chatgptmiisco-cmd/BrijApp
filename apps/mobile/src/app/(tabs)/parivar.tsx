import { useTranslation } from 'react-i18next';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { ParivarPreview } from '@/features/parivar/ParivarPreview';

export default function ParivarTab() {
  const { t } = useTranslation();
  // Preview features exist in development and preview builds only; production keeps the plain "not available" screen.
  if (previewFeaturesEnabled()) {
    return (
      <AppScreen edges={['top']}>
        <AppHeader title={t('modules.parivar.name')} />
        <ParivarPreview />
      </AppScreen>
    );
  }
  return <ModuleScreen module="parivar" />;
}
