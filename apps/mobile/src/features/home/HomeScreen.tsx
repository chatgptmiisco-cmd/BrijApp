import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Flower2, Footprints, HeartHandshake, Stamp, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { ActionTile } from '@/components/ActionTile';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { PrimaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { ImmersiveCard } from '@/components/ImmersiveCard';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { ProgressRing } from '@/components/Progress';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { formatDuration, formatKm } from '@/features/yatra/format';
import { MODULE_META } from '@/features/modules/module-meta';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useYatraStore } from '@/stores/yatra-store';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

/** Branded app header: the feather mark and the wordmark. */
function BrandHeader() {
  const { t } = useTranslation();
  return (
    <View style={styles.brand} accessibilityRole="header">
      <Art name="brandMark" width={32} />
      <AppText variant="subtitle" weight="bold">
        {t('common.appName')}
      </AppText>
    </View>
  );
}

/**
 * Compact devotional hero (about 150 units, not a full-bleed banner): the greeting on the brand
 * gradient with an original Govardhan landscape and a peacock feather. No photograph or licensed
 * painting is used here.
 */
function Hero() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [width, setWidth] = useState(360);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.hero} onLayout={onLayout}>
      <LinearGradient
        colors={theme.gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.heroHills}>
        <Art name="heroHills" width={Math.max(width, 360)} onBrand opacity={0.4} />
      </View>
      <View pointerEvents="none" style={styles.heroFeather}>
        <Art name="feather" width={92} opacity={0.95} />
      </View>
      <View style={styles.heroText}>
        <AppText variant="headline" color="onHero" accessibilityRole="header">
          {t('home.greeting')}
        </AppText>
        <AppText variant="small" color="onHero" style={styles.heroSub}>
          {t('home.heroTitle')}
        </AppText>
      </View>
    </View>
  );
}

/** The primary action: start a journey, or return to the one in progress. */
function JourneyAction() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const open = useYatraStore((s) => s.open);
  const yatraEnabled = useModuleEnabled('yatra');

  if (open) {
    const km = t('yatra.km', { value: formatKm(open.distanceM, intlLocaleFor(language)) });
    return (
      <SpiritualCard tone="tinted" style={styles.activeCard}>
        <View style={styles.activeTop}>
          <StatusPill
            label={open.state === 'RECORDING' ? t('yatra.recording') : t('ui.journeyInProgress')}
            tone="primary"
          />
          <AppText variant="small" color="textSecondary" numberOfLines={1} style={styles.grow}>
            {open.name}
          </AppText>
        </View>
        <AppText variant="display">
          {km} · {formatDuration(open.activeMs)}
        </AppText>
        <PrimaryButton
          size="sm"
          label={t('ui.continueJourney')}
          icon={<Footprints size={18} color={colors.onPrimary} />}
          onPress={() => router.navigate('/yatra')}
        />
      </SpiritualCard>
    );
  }

  return (
    <View style={styles.cta}>
      <PrimaryButton
        label={t('home.startParikrama')}
        icon={<Footprints size={20} color={colors.onPrimary} />}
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
  );
}

/** Real state only: the first active sankalp, or journeys saved so far, or a short honest note. */
function ActivityCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const goal = useSankalpStore((s) => s.goals.find((g) => g.status === 'active'));
  const progress = useSankalpStore((s) => (goal ? s.progress[goal.id] : undefined));
  const stats = useYatraStore((s) => s.stats);

  if (goal && progress) {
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
            size={60}
            strokeWidth={7}
            label={goal.title}
            centerText={`${Math.round(progress.fraction * 100)}%`}
          />
          <View style={styles.grow}>
            <AppText variant="caption" weight="semibold" color="textSecondary">
              {t('sankalp.todayCardTitle')}
            </AppText>
            <AppText variant="bodyLarge" numberOfLines={2}>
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

  if (stats.savedCount > 0) {
    return (
      <SpiritualCard
        onPress={() => router.push('/journey/history')}
        accessibilityLabel={t('yatra.historyCta')}
      >
        <View style={styles.statRow}>
          <View style={styles.grow}>
            <AppText variant="caption" weight="semibold" color="textSecondary">
              {t('yatra.statsSaved')}
            </AppText>
            <AppText variant="title">{stats.savedCount}</AppText>
          </View>
          <View style={styles.grow}>
            <AppText variant="caption" weight="semibold" color="textSecondary">
              {t('yatra.statsGps')}
            </AppText>
            <AppText variant="title">
              {t('yatra.km', { value: formatKm(stats.gpsDistanceM, intlLocaleFor(language)) })}
            </AppText>
          </View>
        </View>
      </SpiritualCard>
    );
  }

  return (
    <SpiritualCard tone="accent">
      <AppText variant="small" color="textSecondary">
        {t('home.newUserNote')}
      </AppText>
    </SpiritualCard>
  );
}

/**
 * The six original modules as an asymmetric set rather than six identical boxes: two tiles, one
 * wide illustrated card, two tiles, one slim row.
 */
function Modules() {
  const { t } = useTranslation();
  const router = useRouter();
  const sankalpOn = useModuleEnabled('sankalp');
  const yatraOn = useModuleEnabled('yatra');
  const shravanOn = useModuleEnabled('shravan');
  const passportOn = useModuleEnabled('passport');
  const parivarOn = useModuleEnabled('parivar');
  const sevaOn = useModuleEnabled('seva');
  const soon = t('common.comingSoon');
  const go = (m: keyof typeof MODULE_META) => () => router.push(MODULE_META[m].route);
  const enter = useEntering();

  return (
    <View style={styles.modules}>
      <Animated.View entering={enter(0)} style={styles.pair}>
        <ActionTile
          title={t('modules.yatra.name')}
          subtitle={t('ui.shortYatra')}
          icon={Footprints}
          art="feather"
          tone="tint"
          {...(yatraOn ? {} : { status: soon })}
          onPress={go('yatra')}
        />
        <ActionTile
          title={t('modules.sankalp.name')}
          subtitle={t('ui.shortSankalp')}
          icon={Flower2}
          art="lotus"
          tone="accent"
          {...(sankalpOn ? {} : { status: soon })}
          onPress={go('sankalp')}
        />
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <ImmersiveCard
          title={t('modules.shravan.name')}
          subtitle={t('ui.shortShravan')}
          art="flute"
          variant="brand"
          height={128}
          {...(shravanOn ? {} : { status: soon })}
          onPress={go('shravan')}
        />
      </Animated.View>

      <Animated.View entering={enter(2)} style={styles.pair}>
        <ActionTile
          title={t('modules.passport.name')}
          subtitle={t('ui.shortPassport')}
          icon={Stamp}
          art="templeArch"
          tone="accent"
          {...(passportOn ? {} : { status: soon })}
          onPress={go('passport')}
        />
        <ActionTile
          title={t('modules.parivar.name')}
          subtitle={t('ui.shortParivar')}
          icon={Users}
          art="tulsi"
          tone="tint"
          {...(parivarOn ? {} : { status: soon })}
          onPress={go('parivar')}
        />
      </Animated.View>

      <Animated.View entering={enter(3)}>
        <ListGroup>
          <ListRow
            icon={HeartHandshake}
            title={t('modules.seva.name')}
            subtitle={t('ui.shortSeva')}
            {...(sevaOn ? {} : { value: soon })}
            onPress={go('seva')}
          />
        </ListGroup>
      </Animated.View>
    </View>
  );
}

/**
 * Home: a warm entry point, the primary journey action, the user's real activity and the six
 * modules. It shows only real state; there is no community or NGO data yet, so none is shown.
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const enter = useEntering();
  return (
    <AppScreen>
      <BrandHeader />
      <Animated.View entering={enter(0)}>
        <Hero />
      </Animated.View>
      <Animated.View entering={enter(1)}>
        <JourneyAction />
      </Animated.View>
      <Animated.View entering={enter(2)}>
        <ActivityCard />
      </Animated.View>
      <View style={styles.sectionGap} />
      <SectionHeader title={t('ui.yourBraj')} />
      <Modules />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  hero: {
    height: 156,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-start',
  },
  // sits low so the landscape stays below the greeting text (the card clips the lower part)
  heroHills: { position: 'absolute', left: 0, right: 0, bottom: -46, alignItems: 'flex-end' },
  heroFeather: { position: 'absolute', right: 14, top: 10 },
  heroText: { padding: spacing.lg, gap: spacing.xs, maxWidth: '64%' },
  heroSub: { opacity: 0.92 },
  cta: { gap: spacing.sm, marginVertical: spacing.lg },
  activeCard: { marginVertical: spacing.lg, gap: spacing.md },
  activeTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionGap: { height: spacing.xl },
  grow: { flex: 1, gap: 2 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  statRow: { flexDirection: 'row', gap: spacing.md },
  modules: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.md },
});
