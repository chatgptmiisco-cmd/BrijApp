import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Footprints } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { SectionHeader } from '@/components/SectionHeader';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { ModuleCard } from '@/features/modules/ModuleCard';
import { HOME_MODULE_ORDER } from '@/features/modules/module-meta';
import { HERO_IMAGE } from '@/theme/images';
import { useTheme } from '@/theme/ThemeProvider';
import { useRouter } from 'expo-router';
import { ProgressRing } from '@/components/Progress';
import { useSankalpStore } from '@/stores/sankalp-store';

/** Pairs modules into rows so the grid works at any text size (rows grow with their content). */
function pairs<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += 2) out.push(items.slice(i, i + 2));
  return out;
}

/** Real data only: shows the first active sankalp, or the honest empty note when there is none. */
function TodaySankalp() {
  const { t } = useTranslation();
  const router = useRouter();
  const goal = useSankalpStore((s) => s.goals.find((g) => g.status === 'active'));
  const progress = useSankalpStore((s) => (goal ? s.progress[goal.id] : undefined));

  if (!goal || !progress) {
    return (
      <SpiritualCard>
        <AppText color="textSecondary">{t('home.newUserNote')}</AppText>
      </SpiritualCard>
    );
  }
  const unit = t(`sankalp.units.${goal.unit}`);
  return (
    <SpiritualCard
      onPress={() => router.push({ pathname: '/sankalp/[id]', params: { id: goal.id } })}
      accessibilityLabel={t('sankalp.progressLabel', {
        name: goal.title,
        total: progress.total,
        target: progress.target,
        unit,
      })}
    >
      <View style={styles.todayRow}>
        <ProgressRing
          value={progress.fraction}
          size={64}
          strokeWidth={7}
          label={goal.title}
          centerText={`${Math.round(progress.fraction * 100)}%`}
        />
        <View style={styles.todayText}>
          <AppText variant="small" color="textSecondary">
            {t('sankalp.todayCardTitle')}
          </AppText>
          <AppText weight="semibold" numberOfLines={2}>
            {goal.title}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
          </AppText>
        </View>
      </View>
    </SpiritualCard>
  );
}

/**
 * Home: emotional entry point, the primary journey action, and all six modules. It shows only real
 * state — there is no progress, community or NGO data yet, so none is displayed (spec §4.4).
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const router = useRouter();
  const yatraEnabled = useModuleEnabled('yatra');

  return (
    <AppScreen>
      <Animated.View entering={FadeInDown.duration(350)} style={styles.hero}>
        <Image
          source={HERO_IMAGE}
          contentFit="cover"
          contentPosition="center"
          style={StyleSheet.absoluteFill}
          accessible={false}
        />
        <LinearGradient colors={theme.gradients.hero} style={StyleSheet.absoluteFill} />
        <View style={styles.heroText}>
          <AppText variant="headline" color="onHero" accessibilityRole="header">
            {t('home.greeting')}
          </AppText>
          <AppText variant="bodyLarge" color="onHero">
            {t('home.heroTitle')}
          </AppText>
        </View>
      </Animated.View>

      <View style={styles.cta}>
        <PrimaryButton
          label={t('home.startParikrama')}
          icon={<Footprints size={22} color={colors.onPrimary} />}
          disabled={!yatraEnabled}
          onPress={() => router.push('/yatra')}
          accessibilityHint={yatraEnabled ? undefined : t('home.startParikramaSoon')}
        />
        {!yatraEnabled ? (
          <AppText variant="small" color="textSecondary" align="center">
            {t('home.startParikramaSoon')}
          </AppText>
        ) : null}
      </View>

      <TodaySankalp />

      <View style={styles.sectionGap} />
      <SectionHeader title={t('home.modulesTitle')} subtitle={t('home.modulesSubtitle')} />
      <View style={styles.grid}>
        {pairs(HOME_MODULE_ORDER).map((row) => (
          <View key={row.join('-')} style={styles.row}>
            {row.map((module) => (
              <View key={module} style={styles.cell}>
                <ModuleCard module={module} />
              </View>
            ))}
            {row.length === 1 ? <View style={styles.cell} /> : null}
          </View>
        ))}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end' },
  heroText: { padding: spacing.lg, gap: spacing.xs },
  cta: { gap: spacing.sm, marginVertical: spacing.lg },
  sectionGap: { height: spacing.xl },
  grid: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  cell: { flex: 1 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  todayText: { flex: 1, gap: 2 },
});
