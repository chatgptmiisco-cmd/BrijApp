import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type ModuleId } from '@mera-braj/domain';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState } from '@/components/States';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { MODULE_META } from './module-meta';

interface ModuleScreenProps {
  module: ModuleId;
  /** Tabs have no back button; stack module screens do. */
  back?: boolean;
  /** Rendered only when the module is enabled. Each phase supplies its real screen here. */
  children?: ReactNode;
}

/**
 * Shared entry screen for a module. While the module's flag is off (all of them in Phase 02) it
 * shows what the module is and an honest "not available yet" message — no fake data, no dead
 * controls. A phase enables its module and passes its real UI as `children`.
 */
export function ModuleScreen({ module, back = false, children }: ModuleScreenProps) {
  const { t } = useTranslation();
  const Icon = MODULE_META[module].icon;
  const enabled = useModuleEnabled(module);

  return (
    <AppScreen edges={back ? ['top', 'bottom'] : ['top']}>
      <AppHeader title={t(`modules.${module}.name`)} back={back} />
      {enabled && children ? (
        children
      ) : (
        <>
          <AppText color="textSecondary">{t(`modules.${module}.tagline`)}</AppText>
          <View style={styles.art} pointerEvents="none">
            <Art name="lotus" width={120} opacity={0.9} />
          </View>
          <EmptyState
            icon={Icon}
            title={t('states.unavailableTitle')}
            body={t('states.unavailableBody')}
          >
            <View style={styles.pill}>
              <StatusPill label={t('common.comingSoon')} tone="primary" />
            </View>
          </EmptyState>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', marginTop: spacing.xl },
  pill: { alignItems: 'center' },
});
