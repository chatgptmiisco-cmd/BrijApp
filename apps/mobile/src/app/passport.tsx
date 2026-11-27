import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { PlacesSection } from '@/features/passport/PlacesSection';
import { QrScannerPreview } from '@/features/passport/QrScannerPreview';
import { VisitsSection } from '@/features/passport/VisitsSection';

export default function PassportScreen() {
  const { t } = useTranslation();
  const [version, setVersion] = useState(0);
  // Preview features exist in development and preview builds only; production keeps the plain "not available" screen.
  if (previewFeaturesEnabled()) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.passport.name')} back />
        <View style={{ gap: spacing.xl }}>
          <PlacesSection onChanged={() => setVersion((v) => v + 1)} />
          <VisitsSection version={version} />
          <QrScannerPreview />
        </View>
      </AppScreen>
    );
  }
  return <ModuleScreen module="passport" back />;
}
