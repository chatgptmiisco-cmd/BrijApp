import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type ModuleId } from '@mera-braj/domain';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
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
          <EmptyState
            icon={Icon}
            title={t('states.unavailableTitle')}
            body={t('states.unavailableBody')}
          />
        </>
      )}
    </AppScreen>
  );
}
