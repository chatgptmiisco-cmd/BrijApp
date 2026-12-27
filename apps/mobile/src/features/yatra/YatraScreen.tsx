import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ChevronDown,
  ChevronUp,
  Ellipsis,
  Footprints,
  History,
  Info,
  PencilLine,
  Trash2,
  TriangleAlert,
} from 'lucide-react-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { mix, radius, screenPadding, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { DestructiveButton, GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { GradientCard, SpiritualCard } from '@/components/Cards';
import { FormInput } from '@/components/FormInput';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toast';
import { useEntering } from '@/theme/motion';
import { useYatraStore } from '@/stores/yatra-store';
import { useTheme } from '@/theme/ThemeProvider';
import { artwork } from '@/theme/artwork';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { canDiscard } from './session-machine';
import { formatDuration, formatKm, signalQuality } from './format';
import { useStartJourney } from './StartJourney';
import { JourneyMap } from '@/core/maps/JourneyMap';
import { LocationMap } from '@/core/maps/LocationMap';
import { type LifetimeStats, type SessionRow } from './yatra-persistence';
import { readPermissionSnapshot, yatraRecorder } from './yatra-recorder';

const STATE_KEY: Record<string, string> = {
  RECORDING: 'yatra.recording',
  PAUSED: 'yatra.pausedState',
  INTERRUPTED: 'yatra.interruptedState',
  FINISHING: 'yatra.reviewTitle',
  PREPARING: 'yatra.recording',
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" weight="semibold" color="textSecondary" numberOfLines={2}>
        {label}
      </AppText>
      <AppText variant="subtitle">{value}</AppText>
    </View>
  );
}

const RING_SIZE = 76;
/** How far the name/start card floats up over the hero's bottom edge. */
const NAME_CARD_OVERLAP = 20;

/** Decorative badge framing the lifetime distance total — a closed ring, not a progress gauge (there is no target to measure against). */
function DistanceRing({ km, label }: { km: string; label: string }) {
  const { colors } = useTheme();
  // Browser only: the text is sized to the ring so a long distance ("1,234.0 km") stays inside it. The phone keeps its fixed 76 px ring.
  const web = Platform.OS === 'web';
  const size = web ? 96 : RING_SIZE;
  const webFont = km.length <= 7 ? 17 : km.length <= 9 ? 14 : 11;
  const r = size / 2 - 4;
  return (
    <View style={[styles.ring, web && { width: size, height: size }]} accessible accessibilityLabel={`${label}: ${km}`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.primary} strokeWidth={3} fill="none" />
      </Svg>
      <View style={[styles.ringText, web && { maxWidth: size - 22 }]}>
        <AppText variant="subtitle" numberOfLines={1} maxScale={1} style={web ? { fontSize: webFont, lineHeight: webFont + 6 } : undefined}>
          {km}
        </AppText>
      </View>
    </View>
  );
}

/** Collapsible statistics: closed by default so the screen stays calm while walking. */
function DetailsPanel({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View style={[styles.details, { backgroundColor: colors.card }]}>
      <PressableScale
        onPress={() => setOpen((v) => !v)}
        feedback
        scaleTo={0.99}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        style={styles.detailsHeader}
      >
        <AppText variant="body" weight="semibold" style={styles.grow}>
          {title}
        </AppText>
        <Chevron size={18} color={colors.textSecondary} />
      </PressableScale>
      {open ? (
        <Animated.View entering={FadeIn.duration(180)} style={styles.detailsBody}>
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}

export function ActiveJourney({
  session,
  foregroundOnly,
  mapHeight,
  workspace,
  controlsFirst,
}: {
  session: SessionRow;
  foregroundOnly: boolean;
  /** Overrides the default map height (the browser layout gives the map more room). */
  mapHeight?: number;
  /** Browser layout: the journey controls form a column beside the map instead of stacking above and below it. */
  workspace?: boolean;
  /** Small browser screens: distance, time and Pause / Finish sit above the map so they are in view without scrolling. */
  controlsFirst?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const refresh = useYatraStore((s) => s.refresh);
  const refreshOpen = useYatraStore((s) => s.refreshOpen);
  const { height: windowHeight } = useWindowDimensions();
  // Map-first: the path canvas leads the screen (about a third of the display, 240-340 units).
  const canvasHeight = mapHeight ?? Math.max(240, Math.min(340, Math.round(windowHeight * 0.34)));
  const [sheet, setSheet] = useState<null | 'options' | 'confirm'>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // keep the signal age advancing between batches
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  // While recording, re-read the stored journey every 2 s (the DB, not memory, is the truth).
  useEffect(() => {
    if (session.state !== 'RECORDING') return;
    const id = setInterval(() => void refreshOpen(), 2000);
    return () => clearInterval(id);
  }, [session.state, refreshOpen]);

  const intl = intlLocaleFor(language);
  const age = session.lastFixAtMs === null ? null : now - session.lastFixAtMs;
  const quality = signalQuality({ lastFixAgeMs: age, lastAccuracyM: session.lastAccuracyM });
  const signalText = t(
    quality === 'good'
      ? 'yatra.signalGood'
      : quality === 'degraded'
        ? 'yatra.signalDegraded'
        : 'yatra.signalNone',
  );
  const signalTone = quality === 'good' ? 'success' : quality === 'degraded' ? 'warning' : 'neutral';
  const recording = session.state === 'RECORDING';
  const resumable = session.state === 'PAUSED' || session.state === 'INTERRUPTED';

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const resume = () =>
    run(async () => {
      const snap = await readPermissionSnapshot();
      const ok = await yatraRecorder.resume(session, snap.background === 'granted');
      if (!ok) toast.show(t('yatra.startFailed'), 'error');
    });

  const finish = () =>
    run(async () => {
      await yatraRecorder.beginFinish(session);
      router.push('/journey/review');
    });

  return (
    <View style={workspace ? styles.workspace : styles.gap}>
      <View style={styles.pills}>
        <StatusPill label={t(STATE_KEY[session.state] ?? 'yatra.recording')} tone="primary" />
        {recording ? (
          <StatusPill label={`${t('yatra.signalLabel')}: ${signalText}`} tone={signalTone} />
        ) : null}
      </View>
      <AppText variant="small" color="textSecondary" numberOfLines={1}>
        {session.name}
      </AppText>

      {controlsFirst ? (
        <>
      <View
        style={styles.metrics}
        accessible
        accessibilityLabel={`${t('yatra.distanceLabel')}: ${t('yatra.km', { value: formatKm(session.distanceM, intl) })}. ${t('yatra.timeLabel')}: ${formatDuration(session.activeMs)}`}
        accessibilityLiveRegion="polite"
      >
        <View>
          <AppText variant="caption" weight="semibold" color="textSecondary">
            {t('yatra.distanceLabel')}
          </AppText>
          <AppText variant="metric">{t('yatra.km', { value: formatKm(session.distanceM, intl) })}</AppText>
        </View>
        <View>
          <AppText variant="caption" weight="semibold" color="textSecondary">
            {t('yatra.timeLabel')}
          </AppText>
          <AppText variant="headline">{formatDuration(session.activeMs)}</AppText>
        </View>
      </View>

      {session.uncertain ? (
        <View
          style={[styles.gap_note, { backgroundColor: mix(colors.card, colors.warning, 0.12) }]}
          accessibilityRole="alert"
        >
          <TriangleAlert size={18} color={colors.warning} />
          <AppText variant="small" style={styles.grow}>
            {t('yatra.gapNote')}
          </AppText>
        </View>
      ) : null}

      <View style={styles.controls}>
        {recording ? (
          <SecondaryButton
            label={t('yatra.pause')}
            disabled={busy}
            style={styles.controlSide}
            onPress={() => void run(() => yatraRecorder.pause(session))}
          />
        ) : null}
        {resumable ? (
          <PrimaryButton
            label={t('yatra.resume')}
            disabled={busy}
            style={styles.controlMain}
            onPress={() => void resume()}
          />
        ) : null}
        {session.state === 'FINISHING' ? (
          <PrimaryButton
            label={t('yatra.save')}
            style={styles.controlMain}
            onPress={() => router.push('/journey/review')}
          />
        ) : resumable ? (
          <SecondaryButton
            label={t('yatra.finish')}
            disabled={busy}
            style={styles.controlSide}
            onPress={() => void finish()}
          />
        ) : (
          <PrimaryButton
            label={t('yatra.finish')}
            disabled={busy}
            style={styles.controlMain}
            onPress={() => void finish()}
          />
        )}
      </View>

      <View style={workspace ? styles.workspaceMap : undefined}>
        <JourneyMap
          ownerId={session.ownerId}
          sessionId={session.id}
          pointVersion={session.acceptedCount}
          height={canvasHeight}
          live={recording}
        />
      </View>

        </>
      ) : (
        <>
      <View style={workspace ? styles.workspaceMap : undefined}>
        <JourneyMap
          ownerId={session.ownerId}
          sessionId={session.id}
          pointVersion={session.acceptedCount}
          height={canvasHeight}
          live={recording}
        />
      </View>

      <View
        style={styles.metrics}
        accessible
        accessibilityLabel={`${t('yatra.distanceLabel')}: ${t('yatra.km', { value: formatKm(session.distanceM, intl) })}. ${t('yatra.timeLabel')}: ${formatDuration(session.activeMs)}`}
        accessibilityLiveRegion="polite"
      >
        <View>
          <AppText variant="caption" weight="semibold" color="textSecondary">
            {t('yatra.distanceLabel')}
          </AppText>
          <AppText variant="metric">{t('yatra.km', { value: formatKm(session.distanceM, intl) })}</AppText>
        </View>
        <View>
          <AppText variant="caption" weight="semibold" color="textSecondary">
            {t('yatra.timeLabel')}
          </AppText>
          <AppText variant="headline">{formatDuration(session.activeMs)}</AppText>
        </View>
      </View>

      {session.uncertain ? (
        <View
          style={[styles.gap_note, { backgroundColor: mix(colors.card, colors.warning, 0.12) }]}
          accessibilityRole="alert"
        >
          <TriangleAlert size={18} color={colors.warning} />
          <AppText variant="small" style={styles.grow}>
            {t('yatra.gapNote')}
          </AppText>
        </View>
      ) : null}

      <View style={styles.controls}>
        {recording ? (
          <SecondaryButton
            label={t('yatra.pause')}
            disabled={busy}
            style={styles.controlSide}
            onPress={() => void run(() => yatraRecorder.pause(session))}
          />
        ) : null}
        {resumable ? (
          <PrimaryButton
            label={t('yatra.resume')}
            disabled={busy}
            style={styles.controlMain}
            onPress={() => void resume()}
          />
        ) : null}
        {session.state === 'FINISHING' ? (
          <PrimaryButton
            label={t('yatra.save')}
            style={styles.controlMain}
            onPress={() => router.push('/journey/review')}
          />
        ) : resumable ? (
          <SecondaryButton
            label={t('yatra.finish')}
            disabled={busy}
            style={styles.controlSide}
            onPress={() => void finish()}
          />
        ) : (
          <PrimaryButton
            label={t('yatra.finish')}
            disabled={busy}
            style={styles.controlMain}
            onPress={() => void finish()}
          />
        )}
      </View>

        </>
      )}

      <DetailsPanel title={t('ui.details')}>
        <Stat label={t('yatra.signalLabel')} value={signalText} />
        <Stat label={t('ui.pathPoints', { count: session.acceptedCount })} value={String(session.acceptedCount)} />
        {session.state === 'INTERRUPTED' ? (
          <AppText variant="small" color="textSecondary">
            {t('yatra.recoveredBody')}
          </AppText>
        ) : null}
        {foregroundOnly && recording ? (
          <AppText variant="small" color="textSecondary">
            {t('yatra.foregroundOnlyNote')}
          </AppText>
        ) : null}
      </DetailsPanel>

      {canDiscard(session.state) ? (
        <GhostButton
          label={t('ui.moreOptions')}
          icon={<Ellipsis size={18} color={colors.primary} />}
          onPress={() => setSheet('options')}
        />
      ) : null}

      <BottomSheet
        visible={sheet === 'options'}
        onClose={() => setSheet(null)}
        title={t('ui.moreOptions')}
      >
        <ListGroup>
          <ListRow
            icon={Trash2}
            title={t('yatra.discard')}
            destructive
            onPress={() => setSheet('confirm')}
          />
        </ListGroup>
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'confirm'}
        onClose={() => setSheet(null)}
        title={t('yatra.discardTitle')}
      >
        <AppText color="textSecondary">{t('yatra.discardBody')}</AppText>
        <DestructiveButton
          label={t('yatra.discard')}
          icon={<Trash2 size={18} color={colors.error} />}
          onPress={() => {
            setSheet(null);
            void run(() => yatraRecorder.discard(session));
          }}
        />
        <SecondaryButton label={t('ui.keepRecording')} onPress={() => setSheet(null)} />
      </BottomSheet>
    </View>
  );
}

/** Short local date for the default journey name; falls back to the ISO date if Intl cannot. */
function shortDate(intl: string): string {
  try {
    return new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'short' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Dark brand banner that opens the tab: the page's own title, the ask ("Begin a parikrama"), and why. */
/** The sticky bar pinned to the top while the page scrolls: icon, page title, trailing action. */
function YatraTopBar({ trailing }: { trailing?: ReactNode }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  return (
    <View style={styles.topBar}>
      <LinearGradient
        colors={theme.gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.heroIcon, { backgroundColor: withAlpha(colors.onHero, 0.16) }]}>
        <Footprints size={22} color={colors.onHero} strokeWidth={2} />
      </View>
      <AppText variant="title" color="onHero" numberOfLines={1} style={styles.grow}>
        {t('modules.yatra.name')}
      </AppText>
      {trailing}
    </View>
  );
}

function YatraHero() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  return (
    <View style={styles.hero}>
      <LinearGradient
        colors={theme.gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.heroWatermark}>
        <Image source={artwork('icon.peacock-feather')} contentFit="contain" style={styles.heroFeather} />
      </View>
      <View style={styles.heroBody}>
        <AppText variant="display" display color="onHero" style={styles.heroHeadline}>
          {t('ui.yatraIntroTitle')}
        </AppText>
        <AppText variant="body" color="onHero" style={styles.heroSubtitle}>
          {t('ui.yatraIntroBody')}
        </AppText>
      </View>
    </View>
  );
}

/** Lifetime totals, shown only once there is something real to show (no fabricated placeholder numbers). */
export function StatsCard({ stats, intl }: { stats: LifetimeStats; intl: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <GradientCard style={styles.statsCard}>
      <AppText variant="caption" weight="semibold" color="primary" align="center" style={styles.statsTitle}>
        {t('yatra.statsTitle').toUpperCase()}
      </AppText>
      <View style={styles.statsHead}>
        <DistanceRing
          km={t('yatra.km', { value: formatKm(stats.gpsDistanceM + stats.manualDistanceM, intl) })}
          label={t('yatra.statsTotal')}
        />
        <View style={styles.statsHeadStats}>
          <Stat label={t('yatra.statsSaved')} value={String(stats.savedCount)} />
          <Stat label={t('yatra.statsCompleted')} value={String(stats.completedCount)} />
        </View>
      </View>
      <View style={[styles.statsDivider, { backgroundColor: colors.border }]} />
      <View style={styles.statsRow}>
        <Stat label={t('yatra.statsGps')} value={t('yatra.km', { value: formatKm(stats.gpsDistanceM, intl) })} />
        <Stat
          label={t('yatra.statsManual')}
          value={t('yatra.km', { value: formatKm(stats.manualDistanceM, intl) })}
        />
      </View>
    </GradientCard>
  );
}

export function StartPanel({
  onForegroundOnly,
  stats,
  intl,
  mapHeight,
  hideMap,
}: {
  onForegroundOnly: (v: boolean) => void;
  stats: LifetimeStats;
  intl: string;
  /** Overrides the default map height (the browser layout gives the map more room). */
  mapHeight?: number;
  /** The browser layout draws its own, larger map beside the panel. */
  hideMap?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  // The journey name is optional: it starts as an editable default ("Parikrama · 27 Nov") and if the
  // field is emptied the default is used. `custom === null` means "still the default".
  const defaultName = t('ui.yatraDefaultDated', { date: shortDate(intlLocaleFor(language)) });
  const [custom, setCustom] = useState<string | null>(null);
  const shown = custom ?? defaultName;
  const effectiveName = shown.trim() === '' ? defaultName : shown;
  const [whyOpen, setWhyOpen] = useState(false);
  const { begin, modal, starting } = useStartJourney(effectiveName, onForegroundOnly);

  return (
    <View style={styles.gap}>
      <SpiritualCard tone="raised" style={styles.nameCard}>
        <TourTarget id="yatra.intro">
          <FormInput
            label={t('ui.yatraNameOptional')}
            value={shown}
            onChangeText={setCustom}
            maxLength={120}
            placeholder={defaultName}
          />
        </TourTarget>
        <TourTarget id="yatra.start">
          <PrimaryButton
            label={t('home.startParikrama')}
            icon={<Footprints size={20} color={colors.onPrimary} />}
            onPress={begin}
            loading={starting}
          />
        </TourTarget>
      </SpiritualCard>

      {stats.savedCount > 0 ? <StatsCard stats={stats} intl={intl} /> : null}

      {hideMap ? null : <LocationMap height={mapHeight ?? 160} />}

      <TourTarget id="yatra.why">
        <GhostButton
          label={t('ui.whyLocationLink')}
          icon={<Info size={16} color={colors.primary} />}
          onPress={() => setWhyOpen(true)}
        />
      </TourTarget>
      <BottomSheet visible={whyOpen} onClose={() => setWhyOpen(false)} title={t('ui.whyLocationTitle')}>
        <AppText color="textSecondary">{t('yatra.whyLocation')}</AppText>
        <AppText color="textSecondary">{t('yatra.startIntro')}</AppText>
        <SecondaryButton label={t('common.close')} onPress={() => setWhyOpen(false)} />
      </BottomSheet>
      {modal}
    </View>
  );
}

/** The Yatra tab: begin a journey, or watch and control the one in progress. */
export function YatraScreen() {
  const { t } = useTranslation();
  const { language } = useTheme();
  const router = useRouter();
  const open = useYatraStore((s) => s.open);
  const stats = useYatraStore((s) => s.stats);
  const refresh = useYatraStore((s) => s.refresh);
  const [foregroundOnly, setForegroundOnly] = useState(false);
  const intl = intlLocaleFor(language);
  const enter = useEntering();

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  return (
    <AppScreen stickyFirst>
      <YatraTopBar trailing={<GuideHelpButton tourId="yatra" onHero />} />
      {open ? null : <YatraHero />}
      <GuideOffer tourId="yatra" />
      <Animated.View entering={enter(0)} style={!open ? styles.startOverlap : undefined}>
        {open ? (
          <ActiveJourney session={open} foregroundOnly={foregroundOnly} />
        ) : (
          <StartPanel onForegroundOnly={setForegroundOnly} stats={stats} intl={intl} />
        )}
      </Animated.View>

      <Animated.View entering={enter(2)} style={styles.links}>
        <TourTarget id="yatra.history">
        <ListGroup>
          <ListRow
            icon={History}
            title={t('yatra.historyCta')}
            onPress={() => router.push('/journey/history')}
          />
          {!open ? (
            <ListRow
              icon={PencilLine}
              title={t('yatra.manualCta')}
              onPress={() => router.push('/journey/manual')}
            />
          ) : null}
        </ListGroup>
        </TourTarget>
      </Animated.View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  // Browser workspace: controls in the first column, the map spanning the second (CSS grid; web only, never used by the phone layout).
  workspace: { display: 'grid', gridTemplateColumns: 'minmax(320px, 400px) minmax(0, 1fr)', columnGap: 24, rowGap: 14, alignItems: 'start' } as never,
  workspaceMap: { gridColumn: 2, gridRow: '1 / span 9' } as never,
  gap: { gap: spacing.md },
  grow: { flex: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metrics: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginVertical: spacing.xs },
  gap_note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  controls: { flexDirection: 'row', gap: spacing.md },
  controlMain: { flex: 1.4 },
  controlSide: { flex: 1 },
  details: { borderRadius: radius.xl, overflow: 'hidden' },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  detailsBody: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: 2 },
  statsTitle: { letterSpacing: 0.6 },
  statsCard: { gap: spacing.md, alignItems: 'center' },
  statsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, alignSelf: 'stretch' },
  statsHeadStats: { flex: 1, gap: spacing.md },
  statsDivider: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  ring: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center' },
  ringText: { position: 'absolute', alignItems: 'center', paddingHorizontal: 4 },
  links: { marginTop: spacing.lg },
  topBar: {
    marginHorizontal: -screenPadding,
    paddingHorizontal: screenPadding,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    overflow: 'hidden',
  },
  hero: {
    marginHorizontal: -screenPadding,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl + NAME_CARD_OVERLAP,
    overflow: 'hidden',
  },
  heroWatermark: { position: 'absolute', right: -40, top: -8, width: 170, height: 170, opacity: 0.3 },
  heroFeather: { width: 170, height: 170 },
  heroIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroBody: { marginTop: spacing.xl, maxWidth: '78%' },
  heroHeadline: { lineHeight: 34 },
  heroSubtitle: { marginTop: spacing.xs, opacity: 0.9 },
  startOverlap: { marginTop: -NAME_CARD_OVERLAP },
  nameCard: { borderWidth: 0 },
});
