import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ChevronRight,
  Flower2,
  Footprints,
  HeartHandshake,
  History,
  Moon,
  Settings,
  Stamp,
  Sun,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { ActionTile } from '@/components/ActionTile';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { IconButton } from '@/components/IconButton';
import { ImmersiveCard } from '@/components/ImmersiveCard';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { ProgressRing } from '@/components/Progress';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { MODULE_META } from '@/features/modules/module-meta';
import { malaProgress, type GoalDefinition } from '@/features/sankalp/sankalp-logic';
import { formatDuration, formatJourneyDate, formatKm } from '@/features/yatra/format';
import { type SessionRow } from '@/features/yatra/yatra-persistence';
import { useSankalpStore } from '@/stores/sankalp-store';
import { isPreviewModule } from '@/core/config/feature-flags';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useYatraStore } from '@/stores/yatra-store';
import { useEntering } from '@/theme/motion';
import { APPROVED_HERO_ARTWORK } from '@/theme/images';
import { artwork } from '@/theme/artwork';
import { tileArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';
import { decideHeroAction, greetingPeriod, planDashboard } from './home-state';

/* ------------------------------------------------------------------------------------------ */
/* Header                                                                                      */
/* ------------------------------------------------------------------------------------------ */

/** Compact branded header: feather mark, wordmark and a Settings shortcut. */
function HomeHeader() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.header}>
      <View style={styles.brand} accessibilityRole="header">
        <Art name="brandMark" width={30} />
        <AppText variant="subtitle" display numberOfLines={1}>
          {t('common.appName')}
        </AppText>
      </View>
      <IconButton
        icon={Settings}
        accessibilityLabel={t('settings.title')}
        onPress={() => router.push('/settings')}
      />
    </View>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Hero with the primary action                                                                */
/* ------------------------------------------------------------------------------------------ */

function HeroButton({
  label,
  icon: Icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { theme, colors } = useTheme();
  // light pill on the brand gradient; label in the deep end of that gradient for contrast
  const labelColor = theme.gradients.brand[1];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.heroButton, { backgroundColor: colors.onHero, opacity: disabled ? 0.6 : 1 }]}
    >
      <Icon size={18} color={labelColor} strokeWidth={2.2} />
      <AppText variant="button" weight="bold" numberOfLines={2} style={{ color: labelColor }}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const STATE_LABEL: Record<string, string> = {
  RECORDING: 'yatra.recording',
  PREPARING: 'yatra.recording',
  PAUSED: 'yatra.pausedState',
  INTERRUPTED: 'yatra.interruptedState',
  FINISHING: 'yatra.reviewTitle',
};

/**
 * The hero: greeting, tagline and the ONE primary action, derived from the real Yatra state. It
 * only navigates; the Yatra screen owns the permission steps and the single start path, and Home
 * has no location listener of its own, so a duplicate recording cannot start from here.
 */
function Hero() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, language } = useTheme();
  const open = useYatraStore((s) => s.open);
  const yatraEnabled = useModuleEnabled('yatra');
  const action = decideHeroAction(open);
  const [width, setWidth] = useState(360);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const sceneWidth = Math.min(Math.round(width * 0.72), 270);
  const intl = intlLocaleFor(language);

  const stateLabel = open ? t(STATE_LABEL[open.state] ?? 'yatra.recording') : '';
  const km = open ? t('yatra.km', { value: formatKm(open.distanceM, intl) }) : '';
  const time = open ? formatDuration(open.activeMs) : '';

  return (
    <View style={styles.hero} onLayout={onLayout}>
      <LinearGradient
        colors={theme.gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {APPROVED_HERO_ARTWORK ? (
        // The painting fills the right ~64% of the card and fades into the brand gradient on its
        // left edge, so there is no visible rectangle and the greeting stays readable.
        <View pointerEvents="none" style={styles.heroImageWrap}>
          <Image
            source={APPROVED_HERO_ARTWORK}
            contentFit="cover"
            contentPosition="top"
            style={StyleSheet.absoluteFill}
            accessible={false}
          />
          <LinearGradient
            colors={[theme.gradients.brand[1], withAlpha(theme.gradients.brand[1], 0.55), withAlpha(theme.gradients.brand[1], 0)]}
            locations={[0, 0.3, 0.62]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[withAlpha(theme.gradients.brand[1], 0), withAlpha(theme.gradients.brand[1], 0.5)]}
            start={{ x: 0.5, y: 0.55 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : (
        <View pointerEvents="none" style={styles.heroScene}>
          <Art name="heroScene" width={sceneWidth} onBrand />
        </View>
      )}

      <View style={styles.heroBody}>
        <View style={styles.heroTexts}>
          <AppText
            variant="headline"
            display
            color="onHero"
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {t('home.greeting')}
          </AppText>
          <AppText variant="small" color="onHero" numberOfLines={2} style={styles.heroSub}>
            {t('home.heroTitle')}
          </AppText>
        </View>

        {action.showsProgress && open ? (
          <View
            accessible
            accessibilityLabel={`${stateLabel}. ${km}. ${time}`}
            accessibilityLiveRegion="polite"
            style={styles.heroProgress}
          >
            <AppText variant="caption" weight="bold" color="onHero" style={styles.heroSub}>
              {stateLabel}
            </AppText>
            <AppText variant="title" color="onHero" numberOfLines={1} adjustsFontSizeToFit>
              {km} · {time}
            </AppText>
          </View>
        ) : null}

        <HeroButton
          label={t(action.labelKey)}
          icon={Footprints}
          disabled={!yatraEnabled}
          onPress={() => router.navigate(action.route)}
        />
        {!yatraEnabled ? (
          <AppText variant="caption" color="onHero" style={styles.heroSub}>
            {t('home.startParikramaSoon')}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Dashboard: only cards backed by real data                                                   */
/* ------------------------------------------------------------------------------------------ */

function SankalpCard({
  goal,
  total,
  target,
  fraction,
  japMode,
}: {
  goal: GoalDefinition;
  total: number;
  target: number;
  fraction: number;
  japMode: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const unit = t(`sankalp.units.${goal.unit}`);
  const mala = japMode ? malaProgress(total).malas + 1 : 0;
  return (
    <SpiritualCard
      onPress={() => router.push({ pathname: '/sankalp/[id]', params: { id: goal.id } })}
      accessibilityLabel={t('sankalp.progressLabel', { name: goal.title, total, target, unit })}
      accessibilityHint={japMode ? t('sankalp.openCounter') : undefined}
    >
      <View style={styles.cardRow}>
        <ProgressRing
          value={fraction}
          size={52}
          strokeWidth={6}
          label={goal.title}
          centerText={`${Math.round(fraction * 100)}%`}
        />
        <View style={styles.grow}>
          <AppText variant="caption" weight="semibold" color="textSecondary" numberOfLines={1}>
            {japMode ? t('ui.naamJap') : t('sankalp.todayCardTitle')}
          </AppText>
          <AppText variant="bodyLarge" numberOfLines={1}>
            {goal.title}
          </AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {t('sankalp.progressOf', { total, target, unit })}
            {japMode ? ` · ${t('sankalp.japMala', { n: mala })}` : ''}
          </AppText>
        </View>
        <ChevronRight size={18} color={colors.textSecondary} />
      </View>
    </SpiritualCard>
  );
}

function LatestJourneyCard({ journey }: { journey: SessionRow }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const intl = intlLocaleFor(language);
  const distanceM = journey.source === 'manual' ? (journey.manualDistanceM ?? 0) : journey.distanceM;
  return (
    <SpiritualCard
      onPress={() => router.push({ pathname: '/journey/[id]', params: { id: journey.id } })}
      accessibilityLabel={`${t('ui.latestJourney')}: ${journey.name}`}
    >
      <View style={styles.cardRow}>
        <View style={[styles.well, { backgroundColor: colors.primarySoft }]}>
          <History size={22} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.grow}>
          <AppText variant="caption" weight="semibold" color="textSecondary" numberOfLines={1}>
            {t('ui.latestJourney')}
          </AppText>
          <AppText variant="bodyLarge" numberOfLines={1}>
            {journey.name}
          </AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {formatJourneyDate(journey.startedAt, journey.timezone, intl)} ·{' '}
            {t('yatra.km', { value: formatKm(distanceM, intl) })}
          </AppText>
        </View>
        <StatusPill
          label={t(journey.source === 'gps' ? 'yatra.sourceGps' : 'yatra.sourceManual')}
          tone={journey.source === 'gps' ? 'primary' : 'neutral'}
          dot={false}
        />
      </View>
    </SpiritualCard>
  );
}

/** One compact welcome (never several empty sections), shown only when there is truly nothing yet. */
function WelcomeCard() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SpiritualCard tone="accent">
      <View style={styles.cardRow}>
        <Art name="lotus" width={52} />
        <View style={styles.grow}>
          <AppText variant="bodyLarge" numberOfLines={2}>
            {t('sankalp.emptyTitle')}
          </AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={3}>
            {t('sankalp.emptyBody')}
          </AppText>
        </View>
      </View>
      <SecondaryButton
        size="sm"
        label={t('sankalp.newCta')}
        onPress={() => router.push('/sankalp/new')}
      />
    </SpiritualCard>
  );
}

function Dashboard() {
  const enter = useEntering();
  const open = useYatraStore((s) => s.open);
  const saved = useYatraStore((s) => s.saved);
  const yatraLoaded = useYatraStore((s) => s.loaded);
  const goals = useSankalpStore((s) => s.goals);
  const progress = useSankalpStore((s) => s.progress);
  const sankalpLoading = useSankalpStore((s) => s.loading);
  const sankalpOwner = useSankalpStore((s) => s.loadedForOwner);

  const plan = planDashboard({
    goals,
    hasSavedJourney: saved.length > 0,
    hasOpenJourney: !!open,
    loaded: yatraLoaded && sankalpOwner !== null && !sankalpLoading,
  });
  if (plan.cards.length === 0 && !plan.showWelcome) return null;

  const japGoal = goals.find((g) => g.id === plan.japGoalId);
  const sankalpGoal = goals.find((g) => g.id === plan.sankalpGoalId);
  const latest = saved[0];

  const cards: { key: string; node: ReactNode }[] = [];
  for (const kind of plan.cards) {
    const jp = japGoal ? progress[japGoal.id] : undefined;
    const sp = sankalpGoal ? progress[sankalpGoal.id] : undefined;
    if (kind === 'jap' && japGoal && jp) {
      cards.push({
        key: 'jap',
        node: <SankalpCard goal={japGoal} total={jp.total} target={jp.target} fraction={jp.fraction} japMode />,
      });
    } else if (kind === 'sankalp' && sankalpGoal && sp) {
      cards.push({
        key: 'sankalp',
        node: (
          <SankalpCard goal={sankalpGoal} total={sp.total} target={sp.target} fraction={sp.fraction} japMode={false} />
        ),
      });
    } else if (kind === 'latestJourney' && latest) {
      cards.push({ key: 'latest', node: <LatestJourneyCard journey={latest} /> });
    }
  }

  return (
    <View style={styles.dashboard}>
      {plan.showWelcome ? (
        <Animated.View entering={enter(0)}>
          <WelcomeCard />
        </Animated.View>
      ) : (
        cards.map((card, i) => (
          <Animated.View key={card.key} entering={enter(i)}>
            {card.node}
          </Animated.View>
        ))
      )}
    </View>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* The six modules: asymmetric layout (two tiles, one wide card, two tiles, one slim row)       */
/* ------------------------------------------------------------------------------------------ */

/** Time-of-day greeting under the hero (local clock only; no location, no data). */
function GreetingRow() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [hour] = useState(() => new Date().getHours());
  const period = greetingPeriod(hour);
  const Icon = period === 'evening' ? Moon : Sun;
  return (
    <View style={styles.greetRow} accessible accessibilityLabel={`${t(`ui.greet_${period}`)}. ${t('ui.greetSub')}`}>
      <Icon size={30} color={colors.accent} strokeWidth={1.75} />
      <View style={styles.greetText}>
        <AppText variant="title" display>
          {t(`ui.greet_${period}`)}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {t('ui.greetSub')}
        </AppText>
      </View>
    </View>
  );
}

function Modules() {
  const { t } = useTranslation();
  const router = useRouter();
  const shravanOn = useModuleEnabled('shravan');
  const passportOn = useModuleEnabled('passport');
  const parivarOn = useModuleEnabled('parivar');
  const sevaOn = useModuleEnabled('seva');
  const preview = t('ui.previewTag');
  const go = (m: keyof typeof MODULE_META) => () => router.push(MODULE_META[m].route);
  const enter = useEntering();

  return (
    <View style={styles.modules}>
      <Animated.View entering={enter(0)} style={styles.pair}>
        <ActionTile
          title={t('modules.yatra.name')}
          subtitle={t('ui.shortYatra')}
          icon={Footprints}
          image={artwork(tileArtworkKey('journey'))}
          art="feather"
          tone="tint"
          onPress={go('yatra')}
        />
        <ActionTile
          title={t('modules.sankalp.name')}
          subtitle={t('ui.shortSankalp')}
          icon={Flower2}
          image={artwork(tileArtworkKey('sankalp'))}
          art="lotus"
          tone="accent"
          onPress={go('sankalp')}
        />
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <ImmersiveCard
          title={t('modules.shravan.name')}
          subtitle={t('ui.shortShravan')}
          image={artwork(tileArtworkKey('shravan'))}
          art="flute"
          variant="brand"
          height={128}
          {...(shravanOn && isPreviewModule('shravan') ? { status: preview } : {})}
          onPress={go('shravan')}
        />
      </Animated.View>

      <Animated.View entering={enter(2)} style={styles.pair}>
        <ActionTile
          title={t('modules.passport.name')}
          subtitle={t('ui.shortPassport')}
          icon={Stamp}
          image={artwork(tileArtworkKey('passport'))}
          art="templeArch"
          tone="accent"
          {...(passportOn && isPreviewModule('passport') ? { status: preview } : {})}
          onPress={go('passport')}
        />
        <ActionTile
          title={t('modules.parivar.name')}
          subtitle={t('ui.shortParivar')}
          icon={Users}
          image={artwork(tileArtworkKey('parivar'))}
          art="tulsi"
          tone="tint"
          {...(parivarOn && isPreviewModule('parivar') ? { status: preview } : {})}
          onPress={go('parivar')}
        />
      </Animated.View>

      <Animated.View entering={enter(3)}>
        <ListGroup>
          <ListRow
            icon={HeartHandshake}
            title={t('modules.seva.name')}
            subtitle={t('ui.shortSeva')}
            {...(sevaOn && isPreviewModule('seva') ? { value: preview } : {})}
            onPress={go('seva')}
          />
        </ListGroup>
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Screen                                                                                       */
/* ------------------------------------------------------------------------------------------ */

/**
 * Home: a compact branded header, a devotional hero whose primary action follows the real Yatra
 * state, a dashboard of the person's actual activity (nothing invented, no empty sections) and the
 * six original modules in a compact grid.
 */
export function HomeScreen() {
  const { t } = useTranslation();
  const enter = useEntering();
  const refreshYatra = useYatraStore((s) => s.refresh);
  const refreshSankalp = useSankalpStore((s) => s.refresh);

  // re-read local data whenever Home is shown (cheap SQLite reads; no location access)
  useFocusEffect(
    useCallback(() => {
      void refreshYatra();
      void refreshSankalp();
    }, [refreshYatra, refreshSankalp]),
  );

  return (
    <AppScreen>
      <HomeHeader />
      <Animated.View entering={enter(0)}>
        <Hero />
      </Animated.View>
      <GreetingRow />
      <Dashboard />
      <View style={styles.sectionGap} />
      <SectionHeader title={t('ui.yourBraj')} />
      <Modules />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  greetText: { flex: 1, gap: 2 },
  hero: { borderRadius: radius.xl, overflow: 'hidden', minHeight: 196 },
  heroImageWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '64%' },
  heroScene: { position: 'absolute', right: -4, bottom: -2 },
  heroBody: { padding: spacing.lg, gap: spacing.md, maxWidth: '66%' },
  heroTexts: { gap: spacing.xs },
  heroSub: { opacity: 0.92 },
  heroProgress: { gap: 2 },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  dashboard: { gap: spacing.md, marginTop: spacing.md },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  well: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionGap: { height: spacing.lg },
  modules: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.md },
});
