import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ArrowRight, Clock, Compass, Footprints, Headphones, MapPin } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { ProgressRing } from '@/components/Progress';
import { StatusPill } from '@/components/StatusPill';
import { regionLabel } from '@/core/presence/presence-service';
import { usePresenceSummary } from '@/features/presence/PresenceScreens';
import { malaProgress } from '@/features/sankalp/sankalp-logic';
import { formatJourneyDate, formatKm } from '@/features/yatra/format';
import { useIdentityStore } from '@/stores/identity-store';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useYatraStore } from '@/stores/yatra-store';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { WebButton } from '@/web/ui/WebButton';
import { WebPressable } from '@/web/ui/WebPressable';
import { track } from '@/web/ui/tracking';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { planDashboard } from './home-state';

/**
 * "Your practice" for the browser Home: the person's own sankalp, latest journey and the town they are in, as three
 * designed panels instead of the phone's list cards. Same data and the same rules as the phone dashboard
 * (`planDashboard`): nothing is invented, and an empty state invites the first action instead of showing zeros as progress.
 */
export function PracticeBoard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
  const intl = intlLocaleFor(language);
  const open = useYatraStore((s) => s.open);
  const saved = useYatraStore((s) => s.saved);
  const stats = useYatraStore((s) => s.stats);
  const goals = useSankalpStore((s) => s.goals);
  const progress = useSankalpStore((s) => s.progress);
  const kind = useIdentityStore((s) => s.kind);
  const { summary } = usePresenceSummary();

  const plan = planDashboard({ goals, hasSavedJourney: saved.length > 0, hasOpenJourney: !!open, loaded: true });
  const goal = goals.find((g) => g.id === plan.japGoalId) ?? goals.find((g) => g.id === plan.sankalpGoalId);
  const prog = goal ? progress[goal.id] : undefined;
  const latest = saved[0];
  const jap = !!goal && goal.id === plan.japGoalId;
  const lotus = artwork('icon.lotus-pink');

  const town = kind === 'account' && summary?.enabled ? summary.region : null;
  const showNearby = kind === 'account' && !!summary;

  const ringSize = isMobile ? 112 : 148;
  const distanceM = latest ? (latest.source === 'manual' ? (latest.manualDistanceM ?? 0) : latest.distanceM) : 0;

  const sankalpCard = (
    <Panel padding={isMobile ? 24 : 36} style={styles.fill}>
      {lotus ? <Image source={lotus} contentFit="contain" contentPosition="top right" accessible={false} style={styles.lotus} /> : null}
      <View style={[styles.sankalpRow, isMobile && { flexDirection: 'column', alignItems: 'flex-start' }]}>
        <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
          <ProgressRing value={goal && prog ? prog.fraction : 0} size={ringSize} strokeWidth={10} label={goal?.title ?? t('sankalp.tplJap')} />
          <View pointerEvents="none" style={styles.ringCentre}>
            <AppText display variant="headline" color="heading" style={{ fontSize: ringSize > 120 ? 36 : 28, lineHeight: 44 }}>
              {goal && prog ? String(prog.total) : '0'}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {`/ ${goal && prog ? prog.target : 108}`}
            </AppText>
          </View>
        </View>
        <View style={styles.sankalpText}>
          <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
            {(jap || !goal ? t('ui.naamJap') : t('sankalp.todayCardTitle')).toUpperCase()}
          </AppText>
          <AppText display variant="headline" color="heading" numberOfLines={2} style={{ fontSize: isMobile ? 26 : 32, lineHeight: isMobile ? 34 : 42 }}>
            {goal ? goal.title : t('sankalp.tplJap')}
          </AppText>
          <AppText variant="bodyLarge" serif color="textSecondary">
            {goal && prog
              ? `${t('sankalp.progressOf', { total: prog.total, target: prog.target, unit: t(`sankalp.units.${goal.unit}`) })}${jap ? ` · ${t('sankalp.japMala', { n: malaProgress(prog.total).malas + 1 })}` : ''}`
              : t('sankalp.emptyTitle')}
          </AppText>
          <WebButton
            kind="primary"
            label={goal ? t('web.open') : t('web.startSankalp')}
            icon={ArrowRight}
            onPress={() => (goal ? router.push({ pathname: '/sankalp/[id]', params: { id: goal.id } }) : router.push('/sankalp/new'))}
          />
        </View>
      </View>
      <View style={[styles.rule, { backgroundColor: colors.separator }]} />
      {stats.savedCount > 0 ? (
        <View style={[styles.statRow, isMobile && { flexWrap: 'wrap' }]}>
          {[
            [t('yatra.km', { value: formatKm(stats.gpsDistanceM + stats.manualDistanceM, intl) }), t('web.totalDistance')],
            [String(stats.savedCount), t('web.journeysSaved')],
            [String(stats.completedCount), t('web.journeysCompleted')],
          ].map(([value, label]) => (
            <View key={label} style={styles.stat}>
              <AppText display variant="title" color="heading" style={{ fontSize: 26, lineHeight: 32 }}>
                {value}
              </AppText>
              <AppText variant="caption" weight="semibold" color="textSecondary" style={{ letterSpacing: track(1) }}>
                {label}
              </AppText>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.quick}>
          <WebButton kind="quiet" icon={Footprints} label={t('home.startParikrama')} onPress={() => router.push('/yatra')} />
          <WebButton kind="quiet" icon={Headphones} label={t('modules.shravan.name')} onPress={() => router.push('/shravan')} />
          <WebButton kind="quiet" icon={Compass} label={t('nav.explore')} onPress={() => router.push('/explore')} />
        </View>
      )}
    </Panel>
  );

  const journeyCard = (
    <Panel padding={28} style={styles.fill}>
      <View style={styles.cardHead}>
        <View style={[styles.disc, { backgroundColor: colors.primarySoft }]}>
          <Clock size={20} color={colors.primary} />
        </View>
        <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
          {t('ui.latestJourney').toUpperCase()}
        </AppText>
        {latest ? <StatusPill label={t(latest.source === 'gps' ? 'yatra.sourceGps' : 'yatra.sourceManual')} tone={latest.source === 'gps' ? 'success' : 'neutral'} dot={false} /> : null}
      </View>
      {latest ? (
        <>
          <AppText display variant="title" color="heading" numberOfLines={2}>
            {latest.name}
          </AppText>
          <View style={styles.metrics}>
            <AppText display variant="metric" color="heading" style={{ fontSize: 48, lineHeight: 56 }}>
              {formatKm(distanceM, intl)}
            </AppText>
            <AppText variant="bodyLarge" color="textSecondary">
              {t('yatra.km', { value: '' }).trim() || 'km'}
            </AppText>
          </View>
          <AppText variant="small" color="textSecondary">
            {formatJourneyDate(latest.startedAt, latest.timezone, intl)}
          </AppText>
          <WebButton kind="quiet" label={t('web.open')} onPress={() => router.push({ pathname: '/journey/[id]', params: { id: latest.id } })} />
        </>
      ) : (
        <>
          <AppText display variant="title" color="heading">
            {t('ui.historyEmptyTitle')}
          </AppText>
          <AppText variant="body" serif color="textSecondary">
            {t('ui.yatraIntroBody')}
          </AppText>
          <WebButton kind="quiet" label={t('home.startParikrama')} onPress={() => router.push('/yatra')} />
        </>
      )}
    </Panel>
  );

  const nearby = showNearby ? (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={town ? t('presence.cardTitle', { town: regionLabel(town) }) : t('presence.cardOffTitle')}
      onPress={() => router.push((summary?.enabled ? '/nearby' : '/settings/location-tracking') as never)}
      style={({ hovered, focused }) => [
        styles.nearby,
        { backgroundColor: hovered ? colors.primarySoft : withAlpha(colors.accent, 0.12), borderColor: withAlpha(colors.accent, 0.35) },
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      <View style={[styles.disc, { backgroundColor: colors.card }]}>
        <MapPin size={22} color={colors.primary} />
      </View>
      <View style={styles.fill}>
        <AppText display variant="subtitle" color="heading" numberOfLines={2}>
          {town ? t('presence.cardTitle', { town: regionLabel(town) }) : t('presence.cardOffTitle')}
        </AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={2}>
          {town ? t('presence.cardSub') : summary?.enabled ? t('presence.outsideTown') : t('presence.cardOffSub')}
        </AppText>
      </View>
      <ArrowRight size={20} color={colors.primary} />
    </WebPressable>
  ) : null;

  return (
    <View style={[styles.board, !isWide && { flexDirection: 'column' }]}>
      <Reveal style={[styles.left, isWide && { flex: 1.35 }]}>{sankalpCard}</Reveal>
      <Reveal delay={120} style={[styles.right, isWide && { flex: 1 }]}>
        {journeyCard}
        {nearby}
      </Reveal>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flexDirection: 'row', gap: 24, alignItems: 'stretch' },
  left: { minWidth: 0 },
  right: { minWidth: 0, gap: 16 },
  fill: { flex: 1 },
  rule: { height: StyleSheet.hairlineWidth, marginTop: 'auto' as never, marginBottom: 18 },
  statRow: { flexDirection: 'row', gap: 40 },
  stat: { gap: 2 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sankalpRow: { flexDirection: 'row', alignItems: 'center', gap: 32, paddingBottom: 28 },
  sankalpText: { flex: 1, gap: 10, alignItems: 'flex-start', minWidth: 0 },
  ringCentre: { position: 'absolute', alignItems: 'center' },
  lotus: { position: 'absolute', right: -6, top: -4, width: 170, height: 128, opacity: 0.2 },
  mala: { position: 'absolute', right: 28, top: 20, width: 120, height: 120, opacity: 0.9 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  disc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  metrics: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  nearby: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 22, borderWidth: 1, cursor: 'pointer' as never },
});
