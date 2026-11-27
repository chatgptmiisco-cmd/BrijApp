import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type ModuleId } from '@mera-braj/domain';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { StatusPill } from '@/components/StatusPill';
import { useModuleEnabled } from '@/stores/server-flags-store';

interface ModuleScreenProps {
  module: ModuleId;
  /** Tabs have no back button; stack module screens do. */
  back?: boolean;
  /** Rendered only when the module is enabled. Each phase supplies its real screen here. */
  children?: ReactNode;
}

/** Each module keeps its own motif so the placeholder screens are not all the same picture. */
const MODULE_ART: Record<ModuleId, ArtName> = {
  yatra: 'feather',
  shravan: 'flute',
  passport: 'templeArch',
  sankalp: 'lotus',
  parivar: 'tulsi',
  seva: 'lotus',
};

/**
 * Shared entry screen for a module. While the module's flag is off it shows what the module is and an
 * honest "not available yet" message: no fake data, no dead controls. A phase enables its module and
 * passes its real UI as `children`.
 */
export function ModuleScreen({ module, back = false, children }: ModuleScreenProps) {
  const { t } = useTranslation();
  const enabled = useModuleEnabled(module);

  return (
    <AppScreen edges={back ? ['top', 'bottom'] : ['top']}>
      <AppHeader title={t(`modules.${module}.name`)} back={back} />
      {enabled && children ? (
        children
      ) : (
        <>
          <AppText color="textSecondary">{t(`modules.${module}.tagline`)}</AppText>
          <View style={styles.center} accessibilityRole="summary">
            <Art name={MODULE_ART[module]} width={168} />
            <AppText variant="subtitle" align="center" accessibilityRole="header">
              {t('states.unavailableTitle')}
            </AppText>
            <AppText color="textSecondary" align="center">
              {t('states.unavailableBody')}
            </AppText>
            <StatusPill label={t('common.comingSoon')} tone="primary" centered />
          </View>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
});
