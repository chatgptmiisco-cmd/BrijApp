import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Users } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { AppText } from '@/components/AppText';
import { SkeletonLoader } from '@/components/Progress';
import { Crumbs, Fact, InfoPanel, LinkRow } from '@/features/presence/PresenceWebParts';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPage } from '@/web/ui/WebPage';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { useParivarData } from './ParivarScreens';
import { splitDate } from './parivar-view';

/** Weekday, day and month for a YYYY-MM-DD date, in the app language (falls back to the raw date when it cannot be formatted). */
function longDate(date: string, locale: string): string {
  const parts = splitDate(date);
  if (!parts) return date;
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(parts.year, parts.month, parts.day));
  } catch {
    return date;
  }
}

/** One event: the date, title and place in a reading column, and the "I will attend" choice in a side panel (kept on this browser only). */
export function EventWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const { isMobile, isWide } = useBreakpoint();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { communities, events, rsvps, loaded } = useParivarData();
  const e = events.find((x) => x.id === id);
  const community = communities.find((c) => c.id === e?.communityId);
  const going = id ? rsvps.chosen.has(id) : false;
  const intl = intlLocaleFor(language);
  const parts = useMemo(() => (e ? splitDate(e.date) : null), [e]);
  const month = parts ? new Intl.DateTimeFormat(intl, { month: 'short' }).format(new Date(parts.year, parts.month, 1)) : '';

  const crumbs = (
    <Crumbs label={t('web.explore.crumbs')} items={[{ label: t('nav.parivar'), href: '/parivar' }, { label: t('ui.eventsTitle') }, ...(e ? [{ label: e.title }] : [])]} />
  );

  if (!loaded) {
    return (
      <WebPage maxWidth={960}>
        {crumbs}
        <View style={styles.skeleton} accessibilityLabel={t('common.loading')} accessibilityLiveRegion="polite">
          <SkeletonLoader height={36} width="55%" />
          <SkeletonLoader height={220} borderRadius={24} />
        </View>
      </WebPage>
    );
  }
  if (!e) {
    return (
      <WebPage maxWidth={960}>
        {crumbs}
        <WebEmpty icon={Users} title={t('ui.eventNotFound')} actionLabel={t('web.explore.backToParivar')} onAction={() => router.replace('/parivar' as never)} />
      </WebPage>
    );
  }

  const main = (
    <Panel padding={isMobile ? 22 : 36} style={styles.mainPanel}>
      <View style={styles.head}>
        {parts ? (
          <View style={[styles.date, { backgroundColor: colors.primarySoft }]} accessible accessibilityLabel={e.date}>
            <AppText display variant="headline" color="primary">
              {String(parts.day)}
            </AppText>
            <AppText variant="caption" weight="bold" color="primary" style={{ letterSpacing: track(1.4) }}>
              {month.toUpperCase()}
            </AppText>
          </View>
        ) : null}
        <View style={styles.titleCol}>
          <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
            {t('ui.eventsTitle').toUpperCase()}
          </AppText>
          <AppText display variant="display" color="heading" accessibilityRole="header" {...({ 'aria-level': 1 } as object)} style={isMobile ? { fontSize: 30, lineHeight: 38 } : { fontSize: 42, lineHeight: 52 }}>
            {e.title}
          </AppText>
        </View>
      </View>
      <View style={styles.facts}>
        <Fact label={t('web.explore.eventWhen')} value={longDate(e.date, intl)} />
        {e.where !== '' ? <Fact label={t('web.explore.eventWhere')} value={e.where} /> : null}
        {e.capacity !== null ? <Fact label={t('web.explore.eventSeatsLabel')} value={t('ui.eventSeats', { count: e.capacity })} /> : null}
      </View>
      {community ? (
        <View style={styles.community}>
          <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.4) }}>
            {t('web.explore.eventCommunity').toUpperCase()}
          </AppText>
          <LinkRow icon={Users} title={community.name} subtitle={community.city} href={`/community/${encodeURIComponent(community.id)}`} />
        </View>
      ) : null}
    </Panel>
  );
  const side = (
    <InfoPanel title={t('web.explore.eventYourPlace')}>
      {going ? (
        <View style={styles.going} accessibilityLiveRegion="polite">
          <Check size={18} color={colors.primary} />
          <AppText variant="body" weight="semibold" color="heading">
            {t('web.explore.eventGoingState')}
          </AppText>
        </View>
      ) : null}
      {going ? (
        <WebButton kind="quiet" label={t('web.explore.eventCancel')} onPress={() => void rsvps.toggle(e.id)} />
      ) : (
        <WebButton label={t('ui.eventAttend')} onPress={() => void rsvps.toggle(e.id)} />
      )}
      <AppText variant="small" color="textSecondary">
        {t('web.explore.eventLocalOnly')}
      </AppText>
    </InfoPanel>
  );

  return (
    <WebPage maxWidth={1040}>
      {crumbs}
      {isWide ? (
        <View style={styles.split}>
          <View style={styles.flex}>{main}</View>
          <View style={styles.side}>{side}</View>
        </View>
      ) : (
        <View style={styles.stack}>
          {main}
          {side}
        </View>
      )}
    </WebPage>
  );
}

const styles = StyleSheet.create({
  skeleton: { gap: 16 },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  stack: { gap: 24 },
  side: { width: 340, flexShrink: 0 },
  flex: { flex: 1, minWidth: 0 },
  mainPanel: { gap: 28 },
  head: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  date: { width: 76, height: 84, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titleCol: { flex: 1, minWidth: 0, gap: 6 },
  facts: { gap: 12 },
  community: { gap: 8 },
  going: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
