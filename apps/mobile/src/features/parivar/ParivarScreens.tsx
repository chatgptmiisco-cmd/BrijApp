import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, MapPin, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { ArtThumb, SearchField } from '@/components/discovery';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useChoices, useContentList } from '@/core/content/content-service';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import {
  citiesOf,
  filterCommunities,
  splitDate,
  toCommunityView,
  toEventView,
  upcomingEvents,
  type CommunityView,
  type EventView,
} from './parivar-view';

const nowMs = () => Date.now();

function useParivarData() {
  const { language } = useTheme();
  const communities = useContentList('community');
  const events = useContentList('event');
  const joins = useChoices('community_join');
  const rsvps = useChoices('event_rsvp');
  const views = useMemo(() => communities.items.map((c) => toCommunityView(c, language)), [communities.items, language]);
  const eventViews = useMemo(
    () => upcomingEvents(events.items.map((e) => toEventView(e, language)), localDateOf(nowMs(), deviceTimeZone())),
    [events.items, language],
  );
  return { communities: views, events: eventViews, joins, rsvps, loaded: communities.loaded && events.loaded };
}

/* ------------------------------------------------------------------ small pieces */

function DateBlock({ date }: { date: string }) {
  const { colors, language } = useTheme();
  const parts = splitDate(date);
  if (!parts) return null;
  const month = new Intl.DateTimeFormat(intlLocaleFor(language), { month: 'short' }).format(new Date(parts.year, parts.month, 1));
  return (
    <View style={[styles.dateBlock, { backgroundColor: colors.primarySoft }]} accessible accessibilityLabel={date}>
      <AppText variant="headline" color="primary">
        {String(parts.day)}
      </AppText>
      <AppText variant="caption" weight="bold" color="primary" style={styles.upper}>
        {month}
      </AppText>
    </View>
  );
}

function CommunityCard({ c, joined, onOpen, onToggle }: { c: CommunityView; joined: boolean; onOpen: () => void; onToggle: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}. ${c.city}`}
      style={[styles.card, { backgroundColor: colors.card }]}
    >
      <ArtThumb art="tulsi" size={48} tone="accentSoft" rounded={24} />
      <View style={styles.grow}>
        <AppText weight="bold" numberOfLines={1}>
          {c.name}
        </AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>
          {c.sample ? `${c.city} · ${t('ui.parivarDemo')}` : c.city}
        </AppText>
      </View>
      {joined ? (
        <SecondaryButton size="sm" label={t('ui.parivarJoinedShort')} onPress={onToggle} />
      ) : (
        <PrimaryButton size="sm" label={t('ui.parivarJoinShort')} onPress={onToggle} />
      )}
    </PressableScale>
  );
}

function EventCard({ e, onOpen }: { e: EventView; onOpen: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const meta = [e.where, e.capacity !== null ? t('ui.eventSeats', { count: e.capacity }) : '', e.sample ? t('ui.parivarDemoEvent') : '']
    .filter((x) => x !== '')
    .join(' · ');
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${e.title}. ${e.date}`}
      style={[styles.card, { backgroundColor: colors.card }]}
    >
      <DateBlock date={e.date} />
      <View style={styles.grow}>
        <AppText weight="bold" numberOfLines={2}>
          {e.title}
        </AppText>
        {meta ? (
          <AppText variant="small" color="textSecondary" numberOfLines={2}>
            {meta}
          </AppText>
        ) : null}
      </View>
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ hub (Discover / My groups / Events) */

type Tab = 'discover' | 'mine' | 'events';

export function ParivarHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { communities, events, joins, loaded } = useParivarData();
  const [tab, setTab] = useState<Tab>('discover');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [citySheet, setCitySheet] = useState(false);

  const cities = citiesOf(communities);
  const filtered = filterCommunities(communities, query, city);
  const mine = filtered.filter((c) => joins.chosen.has(c.id));
  const cityIds = new Set(filtered.map((c) => c.id));
  const shownEvents = events.filter((e) => (city === '' && query === '') || cityIds.has(e.communityId));
  const openCommunity = (id: string) => router.push({ pathname: '/community/[id]', params: { id } } as never);
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } } as never);

  return (
    <AppScreen edges={['top']}>
      <AppHeader title={t('modules.parivar.name')} />
      <PressableScale
        onPress={() => setCitySheet(true)}
        accessibilityRole="button"
        accessibilityLabel={`${t('ui.parivarCity')}: ${city === '' ? t('ui.parivarAllCities') : city}`}
        style={styles.cityRow}
      >
        <MapPin size={18} color={colors.primary} />
        <AppText weight="semibold">{city === '' ? t('ui.parivarAllCities') : city}</AppText>
        <ChevronDown size={18} color={colors.textSecondary} />
      </PressableScale>
      <SearchField value={query} onChangeText={setQuery} placeholder={t('ui.parivarSearch')} clearLabel={t('ui.clearSearch')} />
      <SegmentedControl
        accessibilityLabel={t('modules.parivar.name')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'discover', label: t('ui.parivarDiscover') },
          { value: 'mine', label: t('ui.parivarMine') },
          { value: 'events', label: t('ui.eventsTitle') },
        ]}
      />
      {communities.some((c) => c.sample) ? <StatusPill label={t('ui.parivarPreviewShort')} tone="warning" /> : null}

      {!loaded ? (
        <SkeletonLoader height={72} borderRadius={radius.xl} />
      ) : tab === 'discover' ? (
        <>
          <View style={[styles.hero, { backgroundColor: colors.accentSoft }]}>
            <View pointerEvents="none" style={styles.heroArt}>
              <Art name="tulsi" width={120} />
            </View>
            <AppText variant="title" style={styles.heroText}>
              {t('ui.parivarHeroTitle')}
            </AppText>
            <AppText variant="small" color="textSecondary" style={styles.heroText}>
              {t('ui.parivarHeroSub')}
            </AppText>
          </View>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('ui.parivarNear')}
          </AppText>
          {filtered.length === 0 ? (
            <AppText color="textSecondary">{communities.length === 0 ? t('ui.contentEmptyHint') : t('ui.parivarNoMatch')}</AppText>
          ) : (
            filtered.map((c) => (
              <CommunityCard key={c.id} c={c} joined={joins.chosen.has(c.id)} onOpen={() => openCommunity(c.id)} onToggle={() => void joins.toggle(c.id)} />
            ))
          )}
          {shownEvents.length > 0 ? (
            <>
              <AppText variant="subtitle" accessibilityRole="header">
                {t('ui.parivarUpcoming')}
              </AppText>
              {shownEvents.slice(0, 2).map((e) => (
                <EventCard key={e.id} e={e} onOpen={() => openEvent(e.id)} />
              ))}
            </>
          ) : null}
        </>
      ) : tab === 'mine' ? (
        mine.length === 0 ? (
          <EmptyState icon={Users} title={t('ui.parivarMineEmpty')} body={t('ui.parivarMineEmptyBody')} />
        ) : (
          mine.map((c) => (
            <CommunityCard key={c.id} c={c} joined onOpen={() => openCommunity(c.id)} onToggle={() => void joins.toggle(c.id)} />
          ))
        )
      ) : shownEvents.length === 0 ? (
        <EmptyState icon={Users} title={t('ui.noEvents')} body="" />
      ) : (
        shownEvents.map((e) => <EventCard key={e.id} e={e} onOpen={() => openEvent(e.id)} />)
      )}

      <BottomSheet visible={citySheet} onClose={() => setCitySheet(false)} title={t('ui.parivarCity')}>
        <ListRow
          title={t('ui.parivarAllCities')}
          selected={city === ''}
          onPress={() => {
            setCity('');
            setCitySheet(false);
          }}
        />
        {cities.map((c) => (
          <ListRow
            key={c}
            title={c}
            selected={city === c}
            onPress={() => {
              setCity(c);
              setCitySheet(false);
            }}
          />
        ))}
      </BottomSheet>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ community details */

export function CommunityDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { communities, events, joins, loaded } = useParivarData();
  const c = communities.find((x) => x.id === id);
  const mine = events.filter((e) => e.communityId === id);
  const joined = id ? joins.chosen.has(id) : false;

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('modules.parivar.name')} back />
      {!loaded ? (
        <SkeletonLoader height={160} borderRadius={radius.xl} />
      ) : !c ? (
        <EmptyState icon={Users} title={t('ui.parivarNotFound')} body="" />
      ) : (
        <>
          <View style={[styles.cover, { backgroundColor: colors.accentSoft }]}>
            <Art name="tulsi" width={130} />
          </View>
          <View style={styles.tags}>
            <StatusPill label={c.city} tone="primary" />
            {c.sample ? <StatusPill label={t('ui.parivarDemo')} tone="warning" /> : null}
          </View>
          <AppText variant="title" accessibilityRole="header">
            {c.name}
          </AppText>
          <AppText color="textSecondary">{c.about}</AppText>
          {joined ? (
            <SecondaryButton label={t('ui.parivarJoined')} onPress={() => void joins.toggle(c.id)} />
          ) : (
            <PrimaryButton label={t('ui.parivarJoin')} onPress={() => void joins.toggle(c.id)} />
          )}
          <AppText variant="caption" color="textSecondary">
            {t('ui.parivarLocalOnly')}
          </AppText>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('ui.parivarUpcoming')}
          </AppText>
          {mine.length === 0 ? (
            <AppText variant="small" color="textSecondary">
              {t('ui.noEvents')}
            </AppText>
          ) : (
            mine.map((e) => (
              <EventCard key={e.id} e={e} onOpen={() => router.push({ pathname: '/event/[id]', params: { id: e.id } } as never)} />
            ))
          )}
        </>
      )}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ event details */

export function EventDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { communities, events, rsvps, loaded } = useParivarData();
  const e = events.find((x) => x.id === id);
  const community = communities.find((c) => c.id === e?.communityId);
  const going = id ? rsvps.chosen.has(id) : false;

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.eventsTitle')} back />
      {!loaded ? (
        <SkeletonLoader height={160} borderRadius={radius.xl} />
      ) : !e ? (
        <EmptyState icon={Users} title={t('ui.eventNotFound')} body="" />
      ) : (
        <>
          <View style={styles.eventHead}>
            <DateBlock date={e.date} />
            <View style={styles.grow}>
              <AppText variant="title" accessibilityRole="header">
                {e.title}
              </AppText>
              {e.sample ? <StatusPill label={t('ui.parivarDemoEvent')} tone="warning" /> : null}
            </View>
          </View>
          <AppText color="textSecondary">{[e.date, e.where].filter((x) => x !== '').join(' · ')}</AppText>
          {e.capacity !== null ? <AppText color="textSecondary">{t('ui.eventSeats', { count: e.capacity })}</AppText> : null}
          {community ? (
            <ListRow
              title={community.name}
              subtitle={community.city}
              onPress={() => router.push({ pathname: '/community/[id]', params: { id: community.id } } as never)}
            />
          ) : null}
          {going ? (
            <SecondaryButton label={t('ui.eventGoing')} onPress={() => void rsvps.toggle(e.id)} />
          ) : (
            <PrimaryButton label={t('ui.eventAttend')} onPress={() => void rsvps.toggle(e.id)} />
          )}
          <AppText variant="caption" color="textSecondary">
            {t('ui.parivarLocalOnly')}
          </AppText>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 2 },
  upper: { textTransform: 'uppercase' },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
  dateBlock: { width: 52, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: radius.xxl, padding: spacing.xl, gap: spacing.xs, overflow: 'hidden', minHeight: 130, justifyContent: 'flex-end' },
  heroArt: { position: 'absolute', right: -10, top: -6, opacity: 0.85 },
  heroText: { maxWidth: '70%' },
  cover: { borderRadius: radius.xxl, height: 150, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  eventHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
