import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Calendar, Check, ChevronDown, ChevronRight, HeartHandshake, MapPin, Users, type LucideIcon } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { mix, radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { TitleBadge } from '@/components/TitleBadge';
import { Art } from '@/components/art/Art';
import { tileWash } from '@/theme/devotional';
import { DevotionalHero } from '@/components/DevotionalHero';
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
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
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

function ParivarLists({ initialTab, onBack }: { initialTab: Tab; onBack: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { communities, events, joins, loaded } = useParivarData();
  const [tab, setTab] = useState<Tab>(initialTab);
  // The round back button is gone from the header, so the device back action returns to Parivar home.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);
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
    <AppScreen edges={['top']} gap={14} stickyFirst>
      <View style={styles.titleRow}>
        <AppText variant="title" display color="heading" accessibilityRole="header" style={styles.grow}>
          {t('ui.pvTitle')}
        </AppText>
      </View>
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
        accessibilityLabel={t('ui.pvTitle')}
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
          <DevotionalHero artworkKey="parivarHero" fallbackArt="tulsi" title={t('ui.parivarHeroTitle')} subtitle={t('ui.parivarHeroSub')} />
          <AppText variant="subtitle" display color="heading" accessibilityRole="header">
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
              <AppText variant="subtitle" display color="heading" accessibilityRole="header">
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


/* ------------------------------------------------------------------ home (the approved Parivar screen) */

function Tile({ icon: Icon, title, sub, onPress }: { icon: LucideIcon; title: string; sub: string; onPress: () => void }) {
  const { colors, isDark } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={styles.tile}
    >
      <LinearGradient colors={tileWash('blush', colors, isDark, mix)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Icon size={30} color={colors.primary} strokeWidth={2} />
      <AppText variant="small" display color="heading" align="center" numberOfLines={2} maxScale={1.3}>
        {title}
      </AppText>
      <AppText variant="caption" roboto color="textSecondary" align="center" numberOfLines={3} maxScale={1.2}>
        {sub}
      </AppText>
    </PressableScale>
  );
}

function GroupRow({ c, joined, last, onOpen, onToggle }: { c: CommunityView; joined: boolean; last: boolean; onOpen: () => void; onToggle: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pic = artwork('tile.parivar');
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}. ${c.city}`}
      style={[styles.groupRow, !last && { borderBottomColor: colors.separator, borderBottomWidth: StyleSheet.hairlineWidth }]}
    >
      <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
        {pic ? <Image source={pic} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /> : <Art name="tulsi" width={36} />}
      </View>
      <View style={styles.grow}>
        <AppText variant="bodyLarge" roboto weight="medium" numberOfLines={3}>
          {c.name}
        </AppText>
        <View style={styles.cityLine}>
          <MapPin size={15} color={colors.primary} strokeWidth={2} />
          <AppText variant="small" roboto color="textSecondary" numberOfLines={1} style={styles.grow}>
            {c.sample ? `${c.city} · ${t('ui.parivarDemo')}` : c.city}
          </AppText>
        </View>
      </View>
      <PressableScale
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={joined ? t('ui.parivarJoined') : t('ui.parivarJoin')}
        style={[styles.joinBtn, joined ? { backgroundColor: mix(colors.primarySoft, colors.primary, 0.1) } : { borderColor: colors.primary, borderWidth: 1.5 }]}
      >
        {joined ? <Check size={16} color={colors.primary} strokeWidth={2.4} /> : null}
        <AppText variant="small" roboto weight="medium" color="primary" numberOfLines={1} maxScale={1.2}>
          {joined ? t('ui.parivarJoinedShort') : t('ui.parivarJoinShort')}
        </AppText>
      </PressableScale>
    </PressableScale>
  );
}

function ParivarHome({ onGroups, onEvents }: { onGroups: () => void; onEvents: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, colors } = useTheme();
  const { communities, events, joins, loaded } = useParivarData();
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');
  const mine = [...communities].sort((a, b) => Number(joins.chosen.has(b.id)) - Number(joins.chosen.has(a.id))).slice(0, 4);
  const nextEvent = events[0];
  const month = (d: string) => d;

  return (
    <AppScreen edges={['top']} gap={14} stickyFirst>
      <View style={styles.titleRow}>
        <TitleBadge icon={Users} />
        <AppText variant="headline" display color="heading" accessibilityRole="header" style={styles.grow}>
          {t('ui.pvTitle')}
        </AppText>
        <GuideHelpButton tourId="parivar" />
      </View>
      <AppText variant="small" roboto color="textSecondary">
        {t('ui.pvSub')}
      </AppText>
      <GuideOffer tourId="parivar" />

      <TourTarget id="parivar.banner">
      <View style={styles.banner}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {image ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image source={image} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
            <LinearGradient colors={[deep, withAlpha(deep, 0.8), withAlpha(deep, 0)]} locations={[0.22, 0.42, 0.68]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        <View style={styles.bannerText}>
          <AppText variant="headline" display color="onHero">
            {t('ui.pvTitle')}
          </AppText>
          <AppText variant="small" serif color="onHero">
            {t('ui.pvBanner')}
          </AppText>
        </View>
      </View>
      </TourTarget>

      <TourTarget id="parivar.tiles">
      <View style={styles.tiles}>
        <Tile icon={Users} title={t('ui.pvTileGroups')} sub={t('ui.pvTileGroupsSub')} onPress={onGroups} />
        <Tile icon={Calendar} title={t('ui.pvTileEvents')} sub={t('ui.pvTileEventsSub')} onPress={onEvents} />
        <Tile icon={HeartHandshake} title={t('ui.pvTileSeva')} sub={t('ui.pvTileSevaSub')} onPress={() => router.push('/seva' as never)} />
      </View>
      </TourTarget>

      {!loaded ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : (
        <>
          <TourTarget id="parivar.mine">
          <View style={styles.sectionHead}>
            <AppText variant="subtitle" display color="heading" accessibilityRole="header" style={styles.grow}>
              {t('ui.pvMine')}
            </AppText>
            <PressableScale onPress={onGroups} accessibilityRole="button" accessibilityLabel={t('ui.exploreViewAll')} style={styles.viewAll}>
              <AppText variant="small" roboto weight="medium" color="primary">
                {t('ui.exploreViewAll')}
              </AppText>
              <ChevronRight size={16} color={colors.primary} />
            </PressableScale>
          </View>
          </TourTarget>
          {communities.length === 0 ? (
            <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText>
          ) : (
            <View style={[styles.listCard, { backgroundColor: colors.card }]}>
              {mine.map((c, i) => (
                <GroupRow
                  key={c.id}
                  c={c}
                  joined={joins.chosen.has(c.id)}
                  last={i === mine.length - 1}
                  onOpen={() => router.push({ pathname: '/community/[id]', params: { id: c.id } } as never)}
                  onToggle={() => void joins.toggle(c.id)}
                />
              ))}
            </View>
          )}

          {nextEvent ? (
            <>
              <View style={styles.sectionHead}>
                <AppText variant="subtitle" display color="heading" accessibilityRole="header" style={styles.grow}>
                  {t('ui.pvUpdates')}
                </AppText>
                <PressableScale onPress={onEvents} accessibilityRole="button" accessibilityLabel={t('ui.exploreViewAll')} style={styles.viewAll}>
                  <AppText variant="small" roboto weight="medium" color="primary">
                    {t('ui.exploreViewAll')}
                  </AppText>
                  <ChevronRight size={16} color={colors.primary} />
                </PressableScale>
              </View>
              <PressableScale
                onPress={() => router.push({ pathname: '/event/[id]', params: { id: nextEvent.id } } as never)}
                accessibilityRole="button"
                accessibilityLabel={`${nextEvent.title}. ${month(nextEvent.date)}`}
                style={[styles.card, { backgroundColor: colors.card }]}
              >
                <View style={[styles.eventDisc, { backgroundColor: colors.primarySoft }]}>
                  <Calendar size={26} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.grow}>
                  <AppText variant="bodyLarge" roboto weight="medium" numberOfLines={2}>
                    {nextEvent.title}
                  </AppText>
                  <AppText variant="small" roboto color="textSecondary" numberOfLines={2}>
                    {[nextEvent.date, nextEvent.where].filter((x) => x !== '').join(' · ')}
                  </AppText>
                </View>
                <ChevronRight size={20} color={colors.text} />
              </PressableScale>
            </>
          ) : null}
        </>
      )}
    </AppScreen>
  );
}

export function ParivarHub() {
  const [view, setView] = useState<'home' | Tab>('home');
  if (view === 'home') return <ParivarHome onGroups={() => setView('mine')} onEvents={() => setView('events')} />;
  return <ParivarLists initialTab={view} onBack={() => setView('home')} />;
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
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.pvTitle')} />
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
          <AppText variant="subtitle" display color="heading" accessibilityRole="header">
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
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.eventsTitle')} />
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
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 46, height: 46, borderRadius: 23 },
  banner: { height: 142, borderRadius: 20, overflow: 'hidden', justifyContent: 'center' },
  bannerText: { paddingHorizontal: 20, gap: spacing.sm, maxWidth: '60%' },
  tiles: { flexDirection: 'row', gap: spacing.sm + 2 },
  tile: { flex: 1, overflow: 'hidden', alignItems: 'center', gap: 4, paddingTop: 14, paddingBottom: 12, paddingHorizontal: 6, borderRadius: 18 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36 },
  listCard: { borderRadius: 18, paddingHorizontal: 12 },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, paddingVertical: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cityLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  joinBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, minWidth: 76, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  eventDisc: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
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
