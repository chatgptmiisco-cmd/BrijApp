import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import {
  ChevronRight,
  Clock,
  Flower2,
  Footprints,
  Headphones,
  HeartHandshake,
  History,
  MapPin,
  Mic,
  Moon,
  Settings,
  Stamp,
  Sun,
  Sunrise,
  type LucideIcon,
  Library,
} from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { NearbyCard } from '@/features/presence/NearbyCard';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { SpiritualCard } from '@/components/Cards';
import { IconButton } from '@/components/IconButton';
import { FadedArt } from '@/components/FadedArt';
import { FeatureTile } from '@/components/FeatureTile';
import { PressableScale } from '@/components/PressableScale';
import { ProgressBar, ProgressRing } from '@/components/Progress';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { MODULE_META } from '@/features/modules/module-meta';
import { malaProgress, type GoalDefinition } from '@/features/sankalp/sankalp-logic';
import { formatDuration, formatJourneyDate, formatKm } from '@/features/yatra/format';
import { type SessionRow } from '@/features/yatra/yatra-persistence';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useYatraStore } from '@/stores/yatra-store';
import { useEntering } from '@/theme/motion';
import { APPROVED_HERO_ARTWORK } from '@/theme/images';
import { artwork } from '@/theme/artwork';
import { GOLD_GRADIENT, GOLD_LABEL, GOLD_LINE, TILE_WASH } from '@/theme/devotional';
import { tileArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';
import { decideHeroAction, greetingPeriod, planDashboard } from './home-state';

/* ------------------------------------------------------------------------------------------ */
/* Header                                                                                      */
/* ------------------------------------------------------------------------------------------ */

/** Compact branded header: feather mark in a maroon disc, serif wordmark and a Settings shortcut. */
function HomeHeader() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.brand} accessibilityRole="header">
        <View style={[styles.brandDisc, { backgroundColor: colors.primary }]}>
          <Image source={artwork('icon.peacock-feather')} contentFit="contain" style={styles.brandFeather} accessible={false} />
        </View>
        <AppText variant="title" display color="heading" numberOfLines={1} style={styles.grow}>
          {t('common.appName')}
        </AppText>
      </View>
      <IconButton icon={Settings} accessibilityLabel={t('settings.title')} onPress={() => router.push('/settings')} />
    </View>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Hero with the primary action                                                                */
/* ------------------------------------------------------------------------------------------ */

/** Gold pill on the maroon hero (the reference primary action). Label contrast is fixed, see theme/devotional. */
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
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.heroButton, { opacity: disabled ? 0.6 : 1 }]}
    >
      <LinearGradient colors={GOLD_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Icon size={20} color={GOLD_LABEL} strokeWidth={2.2} />
      <AppText variant="button" weight="bold" numberOfLines={2} style={{ color: GOLD_LABEL }}>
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
 * The painting fills the card and dissolves into the maroon on its left, so there is no hard boundary.
 */
function Hero() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, language } = useTheme();
  const open = useYatraStore((s) => s.open);
  const yatraEnabled = useModuleEnabled('yatra');
  const action = decideHeroAction(open);
  const intl = intlLocaleFor(language);
  const deep = theme.gradients.brand[1];
  const homeHero = artwork('homeHero');

  const stateLabel = open ? t(STATE_LABEL[open.state] ?? 'yatra.recording') : '';
  const km = open ? t('yatra.km', { value: formatKm(open.distanceM, intl) }) : '';
  const time = open ? formatDuration(open.activeMs) : '';

  return (
    <View style={styles.hero}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {homeHero ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={homeHero} contentFit="cover" contentPosition="right center" style={StyleSheet.absoluteFill} accessible={false} />
          <LinearGradient
            colors={[deep, withAlpha(deep, 0.82), withAlpha(deep, 0)]}
            locations={[0.18, 0.42, 0.7]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient colors={[withAlpha(deep, 0), withAlpha(deep, 0.45)]} locations={[0.55, 1]} style={StyleSheet.absoluteFill} />
        </View>
      ) : APPROVED_HERO_ARTWORK ? (
        <View pointerEvents="none" style={styles.heroImageWrap}>
          <Image source={APPROVED_HERO_ARTWORK} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} accessible={false} />
          <LinearGradient
            colors={[deep, withAlpha(deep, 0.55), withAlpha(deep, 0)]}
            locations={[0, 0.3, 0.62]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : (
        <View pointerEvents="none" style={styles.heroScene}>
          <Art name="heroScene" width={220} onBrand />
        </View>
      )}

      <View style={styles.heroBody}>
        <View style={styles.heroTexts}>
          <AppText variant="headline" display italic color="onHero" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {t('home.greeting')}
          </AppText>
          <View style={styles.rule}>
            <View style={styles.ruleLine} />
            <View style={styles.ruleDiamond} />
            <View style={styles.ruleLine} />
          </View>
          <AppText variant="small" serif color="onHero" numberOfLines={3} style={styles.heroSub}>
            {t('home.heroTitle')}
          </AppText>
        </View>

        {action.showsProgress && open ? (
          <View accessible accessibilityLabel={`${stateLabel}. ${km}. ${time}`} accessibilityLiveRegion="polite" style={styles.heroProgress}>
            <AppText variant="caption" weight="bold" color="onHero" style={styles.heroSub}>
              {stateLabel}
            </AppText>
            <AppText variant="title" color="onHero" numberOfLines={1} adjustsFontSizeToFit>
              {km} · {time}
            </AppText>
          </View>
        ) : null}

        <HeroButton label={t(action.labelKey)} icon={Footprints} disabled={!yatraEnabled} onPress={() => router.navigate(action.route)} />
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
/* Greeting                                                                                     */
/* ------------------------------------------------------------------------------------------ */

/** Time-of-day greeting (local clock only; no location, no data) over a faint Brij skyline. */
function GreetingRow() {
  const { t } = useTranslation();
  const [hour] = useState(() => new Date().getHours());
  const period = greetingPeriod(hour);
  const Icon = period === 'evening' ? Moon : period === 'morning' ? Sunrise : Sun;
  const skyline = artwork('deco.greeting');
  return (
    <View style={styles.greetRow} accessible accessibilityLabel={`${t(`ui.greet_${period}`)}. ${t('ui.greetSub')}`}>
      {skyline ? (
        <Image source={skyline} contentFit="contain" contentPosition="bottom right" style={styles.skyline} accessible={false} />
      ) : null}
      <Icon size={36} color="#EE9B2E" strokeWidth={1.75} />
      <View style={styles.greetText}>
        <AppText variant="title" display color="heading">
          {t(`ui.greet_${period}`)}
        </AppText>
        <AppText variant="small" serif color="textSecondary" numberOfLines={3}>
          {t('ui.greetSub')}
        </AppText>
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
  const lotus = artwork('icon.lotus-pink');
  return (
    <SpiritualCard
      onPress={() => router.push({ pathname: '/sankalp/[id]', params: { id: goal.id } })}
      accessibilityLabel={t('sankalp.progressLabel', { name: goal.title, total, target, unit })}
      accessibilityHint={japMode ? t('sankalp.openCounter') : undefined}
    >
      {lotus ? <Image source={lotus} contentFit="contain" contentPosition="bottom right" style={styles.cardLotus} accessible={false} /> : null}
      <View style={styles.cardRow}>
        <View style={styles.ringBox}>
          <ProgressRing value={fraction} size={84} strokeWidth={7} label={goal.title} />
          <View pointerEvents="none" style={styles.ringCentre}>
            <Footprints size={20} color={colors.primary} strokeWidth={2} />
            <AppText variant="caption" weight="semibold" maxScale={1.2} numberOfLines={1}>
              {`${total}/${target}`}
            </AppText>
          </View>
        </View>
        <View style={styles.grow}>
          <AppText variant="caption" serif weight="medium" color="textSecondary" numberOfLines={1}>
            {japMode ? t('ui.naamJap') : t('sankalp.todayCardTitle')}
          </AppText>
          <AppText variant="bodyLarge" display color="heading" numberOfLines={2}>
            {goal.title}
          </AppText>
          <AppText variant="small" serif color="textSecondary" numberOfLines={2} style={styles.rightGap}>
            {t('sankalp.progressOf', { total, target, unit })}
            {japMode ? ` · ${t('sankalp.japMala', { n: mala })}` : ''}
          </AppText>
          <View style={styles.barBox}>
            <ProgressBar value={fraction} label={goal.title} />
          </View>
        </View>
        <ChevronRight size={20} color={colors.text} />
      </View>
    </SpiritualCard>
  );
}

function Fact({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      <Icon size={16} color={colors.primary} strokeWidth={2} />
      <AppText variant="small" serif color="textSecondary" numberOfLines={1}>
        {text}
      </AppText>
    </View>
  );
}

function LatestJourneyCard({ journey }: { journey: SessionRow }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const intl = intlLocaleFor(language);
  const distanceM = journey.source === 'manual' ? (journey.manualDistanceM ?? 0) : journey.distanceM;
  const skyline = artwork('deco.brij-silhouette');
  return (
    <SpiritualCard
      onPress={() => router.push({ pathname: '/journey/[id]', params: { id: journey.id } })}
      accessibilityLabel={`${t('ui.latestJourney')}: ${journey.name}`}
    >
      {skyline ? <Image source={skyline} contentFit="contain" contentPosition="bottom right" style={styles.cardSkyline} accessible={false} /> : null}
      <View style={styles.cardRow}>
        <View style={[styles.well, { backgroundColor: colors.primarySoft }]}>
          <History size={26} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.grow}>
          <View style={styles.cardTop}>
            <AppText variant="caption" serif weight="medium" color="textSecondary" numberOfLines={1} style={styles.grow}>
              {t('ui.latestJourney')}
            </AppText>
            <StatusPill
              label={t(journey.source === 'gps' ? 'yatra.sourceGps' : 'yatra.sourceManual')}
              tone={journey.source === 'gps' ? 'success' : 'neutral'}
              dot={false}
            />
          </View>
          <AppText variant="bodyLarge" display color="heading" numberOfLines={2}>
            {journey.name}
          </AppText>
          <View style={styles.facts}>
            <Fact icon={MapPin} text={t('yatra.km', { value: formatKm(distanceM, intl) })} />
            <Fact icon={Clock} text={formatJourneyDate(journey.startedAt, journey.timezone, intl)} />
          </View>
        </View>
      </View>
    </SpiritualCard>
  );
}

/**
 * Before anything is saved, the same two cards as the filled dashboard (Naam jap, Latest journey) are
 * shown in their starting state. They carry no numbers beyond the template's own target (0 of 108), no
 * fake journey and no fake dates; each opens the screen where the first one is created.
 */
function WelcomeCards() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const enter = useEntering();
  const lotus = artwork('icon.lotus-pink');
  const skyline = artwork('deco.brij-silhouette');
  return (
    <>
      <Animated.View entering={enter(0)}>
        <SpiritualCard
          onPress={() => router.push('/sankalp/new')}
          accessibilityLabel={`${t('ui.naamJap')}: ${t('sankalp.tplJap')}`}
          accessibilityHint={t('sankalp.emptyTitle')}
        >
          {lotus ? <Image source={lotus} contentFit="contain" contentPosition="bottom right" style={styles.cardLotus} accessible={false} /> : null}
          <View style={styles.cardRow}>
            <View style={styles.ringBox}>
              <ProgressRing value={0} size={84} strokeWidth={7} label={t('sankalp.tplJap')} />
              <View pointerEvents="none" style={styles.ringCentre}>
                <Footprints size={20} color={colors.primary} strokeWidth={2} />
                <AppText variant="caption" weight="semibold" maxScale={1.2} numberOfLines={1}>
                  0/108
                </AppText>
              </View>
            </View>
            <View style={styles.grow}>
              <AppText variant="caption" serif weight="medium" color="textSecondary" numberOfLines={1}>
                {t('ui.naamJap')}
              </AppText>
              <AppText variant="bodyLarge" display color="heading" numberOfLines={2}>
                {t('sankalp.tplJap')}
              </AppText>
              <AppText variant="small" serif color="textSecondary" numberOfLines={2} style={styles.rightGap}>
                {t('sankalp.emptyTitle')}
              </AppText>
              <View style={styles.barBox}>
                <ProgressBar value={0} label={t('sankalp.tplJap')} />
              </View>
            </View>
            <ChevronRight size={20} color={colors.text} />
          </View>
        </SpiritualCard>
      </Animated.View>
      <Animated.View entering={enter(1)}>
        <SpiritualCard
          onPress={() => router.push('/yatra')}
          accessibilityLabel={`${t('ui.latestJourney')}: ${t('ui.historyEmptyTitle')}`}
          accessibilityHint={t('home.startParikrama')}
        >
          {skyline ? <Image source={skyline} contentFit="contain" contentPosition="bottom right" style={styles.cardSkyline} accessible={false} /> : null}
          <View style={styles.cardRow}>
            <View style={[styles.well, { backgroundColor: colors.primarySoft }]}>
              <History size={26} color={colors.primary} strokeWidth={2} />
            </View>
            <View style={styles.grow}>
              <AppText variant="caption" serif weight="medium" color="textSecondary" numberOfLines={1}>
                {t('ui.latestJourney')}
              </AppText>
              <AppText variant="bodyLarge" display color="heading" numberOfLines={2}>
                {t('ui.historyEmptyTitle')}
              </AppText>
              <View style={styles.facts}>
                <Fact icon={Footprints} text={t('home.startParikrama')} />
              </View>
            </View>
          </View>
        </SpiritualCard>
      </Animated.View>
    </>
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
      cards.push({ key: 'jap', node: <SankalpCard goal={japGoal} total={jp.total} target={jp.target} fraction={jp.fraction} japMode /> });
    } else if (kind === 'sankalp' && sankalpGoal && sp) {
      cards.push({
        key: 'sankalp',
        node: <SankalpCard goal={sankalpGoal} total={sp.total} target={sp.target} fraction={sp.fraction} japMode={false} />,
      });
    } else if (kind === 'latestJourney' && latest) {
      cards.push({ key: 'latest', node: <LatestJourneyCard journey={latest} /> });
    }
  }

  return (
    <View style={styles.dashboard}>
      {plan.showWelcome ? (
        <WelcomeCards />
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
/* The modules: four painted tiles and one slim Seva row. Yatra is the hero action and the     */
/* centre tab, so it is not repeated as a tile.                                                */
/* ------------------------------------------------------------------------------------------ */

function SevaRow({
  title,
  subtitle,
  onPress,
  icon: Icon = HeartHandshake,
  plain,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
  icon?: LucideIcon;
  /** No painting (rows that have none). */
  plain?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const image = plain ? null : artwork(tileArtworkKey('seva'));
  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={[styles.sevaRow, { backgroundColor: isDark ? colors.card : TILE_WASH.row, borderColor: colors.separator }]}
    >
      {image ? <FadedArt source={image} surface={colors.card} anchor="fill" object width="36%" /> : null}
      <View style={[styles.sevaDisc, { backgroundColor: colors.primarySoft }]}>
        <Icon size={26} color={colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.sevaText}>
        <AppText variant="bodyLarge" display color="heading" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="small" serif color="textSecondary" numberOfLines={2}>
          {subtitle}
        </AppText>
      </View>
    </PressableScale>
  );
}

function Modules() {
  const { t } = useTranslation();
  const router = useRouter();
  const go = (m: keyof typeof MODULE_META) => () => router.push(MODULE_META[m].route);
  const enter = useEntering();

  return (
    <View style={styles.modules}>
      <Animated.View entering={enter(0)} style={styles.pair}>
        <FeatureTile
          title={t('modules.yatra.name')}
          subtitle={t('ui.shortYatra')}
          icon={Footprints}
          tone="blush"
          cutout
          imageWidth="42%"
          image={artwork(tileArtworkKey('journey'))}
          art="hills"
          onPress={go('yatra')}
        />
        <FeatureTile
          title={t('modules.sankalp.name')}
          subtitle={t('ui.shortSankalp')}
          icon={Flower2}
          tone="sand"
          cutout
          imageWidth="34%"
          image={artwork(tileArtworkKey('sankalp'))}
          art="lotus"
          onPress={go('sankalp')}
        />
      </Animated.View>

      <Animated.View entering={enter(1)} style={styles.pair}>
        <FeatureTile
          title={t('modules.shravan.name')}
          subtitle={t('ui.shortShravan')}
          icon={Headphones}
          tone="maroon"
          cutout
          imageWidth="38%"
          image={artwork(tileArtworkKey('shravan'))}
          art="flute"
          onPress={go('shravan')}
        />
        <FeatureTile
          title={t('modules.passport.name')}
          subtitle={t('ui.shortPassport')}
          icon={Stamp}
          tone="parchment"
          cutout
          imageWidth="34%"
          image={artwork(tileArtworkKey('passport'))}
          art="templeArch"
          onPress={go('passport')}
        />
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <SevaRow
          title={t('modules.seva.name')}
          subtitle={t('ui.shortSeva')}
          onPress={go('seva')}
        />
      </Animated.View>

      <Animated.View entering={enter(3)}>
        <SevaRow
          title={t('bhajan.title')}
          subtitle={t('bhajan.sub')}
          icon={Mic}
          plain
          onPress={() => router.push('/bhajan' as Href)}
        />
      </Animated.View>

      {previewFeaturesEnabled() ? (
        <Animated.View entering={enter(4)}>
          <SevaRow
            title={t('bhakti.title')}
            subtitle={t('bhakti.sub')}
            icon={Library}
            plain
            onPress={() => router.push('/bhakti' as Href)}
          />
        </Animated.View>
      ) : null}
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
    <AppScreen stickyFirst>
      <HomeHeader />
      <Animated.View entering={enter(0)}>
        <Hero />
      </Animated.View>
      <GreetingRow />
      <Dashboard />
      <NearbyCard />
      <SectionHeader title={t('ui.yourBraj')} />
      <Modules />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  brandDisc: { width: 42, height: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  brandFeather: { width: 26, height: 26 },
  grow: { flex: 1, gap: 2 },
  hero: { borderRadius: radius.xl, overflow: 'hidden', minHeight: 204, justifyContent: 'flex-end' },
  heroImageWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '64%' },
  heroScene: { position: 'absolute', right: -4, bottom: -2 },
  heroBody: { padding: spacing.lg, gap: spacing.md, maxWidth: '62%' },
  heroTexts: { gap: spacing.xs },
  heroSub: { opacity: 0.94 },
  heroProgress: { gap: 2 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, width: 120 },
  ruleLine: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: GOLD_LINE, opacity: 0.8 },
  ruleDiamond: { width: 6, height: 6, backgroundColor: GOLD_LINE, transform: [{ rotate: '45deg' }] },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, overflow: 'hidden' },
  greetText: { flex: 1, gap: 2, maxWidth: '72%' },
  skyline: { position: 'absolute', right: 0, bottom: 0, width: '60%', height: '100%', opacity: 0.55 },
  dashboard: { gap: spacing.md },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardLotus: { position: 'absolute', right: -4, bottom: -8, width: 84, height: 76, opacity: 0.95 },
  cardSkyline: { position: 'absolute', right: 0, bottom: 0, width: 290, height: 44, opacity: 0.6 },
  rightGap: { paddingRight: 56 },
  barBox: { paddingRight: 56, paddingTop: 6 },
  ringBox: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  ringCentre: { position: 'absolute', alignItems: 'center', gap: 1 },
  well: { width: 56, height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingTop: 2 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  modules: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.md },
  sevaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 88,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sevaDisc: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sevaText: { flex: 1, gap: 2, maxWidth: '56%' },
});
