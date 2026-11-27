import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { envResult } from '@/core/config/env';
import { ModuleScreen } from '@/features/modules/ModuleScreen';
import { QrScannerPreview } from '@/features/passport/QrScannerPreview';
import { VisitsSection } from '@/features/passport/VisitsSection';

export default function PassportScreen() {
  const { t } = useTranslation();
  // The QR scanner preview exists only in development builds; it cannot verify codes yet.
  if (envResult.ok && envResult.env.appEnv === 'dev') {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.passport.name')} back />
        <View style={{ gap: spacing.xl }}>
          <VisitsSection />
          <QrScannerPreview />
        </View>
      </AppScreen>
    );
  }
  return <ModuleScreen module="passport" back />;
}
