import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type ModuleId } from '@mera-braj/domain';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { SpiritualCard } from '@/components/Cards';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useTheme } from '@/theme/ThemeProvider';
import { MODULE_META } from './module-meta';

/**
 * Entry card for a module. Disabled modules are clearly labelled "Coming soon" (both visually and
 * to screen readers) and still open their honest "not available yet" screen — never a dead button.
 */
export function ModuleCard({ module }: { module: ModuleId }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const meta = MODULE_META[module];
  const Icon = meta.icon;
  const enabled = useModuleEnabled(module);
  const name = t(`modules.${module}.name`);
  const tagline = t(`modules.${module}.tagline`);

  return (
    <SpiritualCard
      onPress={() => router.push(meta.route)}
      accessibilityLabel={enabled ? name : `${name}. ${t('common.comingSoon')}`}
      accessibilityHint={tagline}
      style={styles.card}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.surface }]}>
        <Icon size={26} color={colors.primary} strokeWidth={1.9} />
      </View>
      <AppText weight="semibold" numberOfLines={3}>
        {name}
      </AppText>
      <AppText variant="small" color="textSecondary" numberOfLines={4}>
        {tagline}
      </AppText>
      {!enabled ? (
        <View
          style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <AppText variant="caption" weight="semibold" color="textSecondary">
            {t('common.comingSoon')}
          </AppText>
        </View>
      ) : null}
    </SpiritualCard>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, gap: spacing.sm, minHeight: 176 },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginTop: 'auto',
  },
});
