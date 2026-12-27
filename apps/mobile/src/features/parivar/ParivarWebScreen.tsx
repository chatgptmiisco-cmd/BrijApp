import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Calendar, Check, ChevronRight, HeartHandshake, MapPin, Search, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { SkeletonLoader } from '@/components/Progress';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebHero } from '@/web/ui/WebHero';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebTabs } from '@/web/ui/WebTabs';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { DateBlock, useParivarData } from './ParivarScreens';
import { citiesOf, filterCommunities, type CommunityView, type EventView } from './parivar-view';

type Tab = 'discover' | 'mine' | 'events';

const focusRing = (colors: { accent: string }, on: boolean) => (on ? ({ outline: `2px solid ${colors.accent}`, outlineOffset: 2 } as never) : null);

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.chip,
        { backgroundColor: on ? colors.primary : hovered ? colors.accentSoft : colors.primarySoft },
        focusRing(colors, focused),
      ]}
    >
      <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.primary }}>
        {label}
      </AppText>
    </WebPressable>
  );
}

function JoinButton({ joined, onToggle, name }: { joined: boolean; onToggle: () => void; name: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={`${joined ? t('ui.parivarJoined') : t('ui.parivarJoin')}: ${name}`}
      accessibilityState={{ selected: joined }}
      onPress={onToggle}
      style={({ hovered, focused }) => [
        styles.join,
        joined ? { backgroundColor: colors.primarySoft } : { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: hovered ? colors.primarySoft : 'transparent' },
        focusRing(colors, focused),
      ]}
    >
      {joined ? <Check size={16} color={colors.primary} strokeWidth={2.4} /> : null}
      <AppText variant="small" weight="semibold" style={{ color: colors.primary }}>
        {joined ? t('ui.parivarJoinedShort') : t('ui.parivarJoinShort')}
      </AppText>
    </WebPressable>
  );
}

function CommunityTile({ c, joined, onOpen, onToggle }: { c: CommunityView; joined: boolean; onOpen: () => void; onToggle: () => void }) {
  const { colors } = useTheme();
  const pic = artwork('tile.parivar');
  return (
    <Panel padding={0} style={styles.tile}>
      <WebPressable
        accessibilityRole="link"
        accessibilityLabel={`${c.name}. ${c.city}`}
        onPress={onOpen}
        style={({ hovered, focused }) => [styles.tileMain, hovered && { backgroundColor: colors.primarySoft }, focusRing(colors, focused)]}
      >
        <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
          {pic ? <Image source={pic} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /> : <Art name="tulsi" width={40} />}
        </View>
        <View style={styles.grow}>
          <AppText weight="bold" color="heading" numberOfLines={3}>
            {c.name}
          </AppText>
          {c.city ? (
            <View style={styles.cityLine}>
              <MapPin size={14} color={colors.primary} />
              <AppText variant="small" color="textSecondary" numberOfLines={2} style={styles.grow}>
                {c.city}
              </AppText>
            </View>
          ) : null}
          {c.about ? (
            <AppText variant="small" color="textSecondary" numberOfLines={2}>
              {c.about}
            </AppText>
          ) : null}
        </View>
      </WebPressable>
      <View style={[styles.tileFoot, { borderTopColor: colors.separator }]}>
        <JoinButton joined={joined} onToggle={onToggle} name={c.name} />
      </View>
    </Panel>
  );
}

function EventRow({ e, onOpen }: { e: EventView; onOpen: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const meta = [e.where, e.capacity !== null ? t('ui.eventSeats', { count: e.capacity }) : ''].filter((x) => x !== '').join(' · ');
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={`${e.title}. ${e.date}`}
      onPress={onOpen}
      style={({ hovered, focused }) => [styles.eventRow, hovered && { backgroundColor: colors.primarySoft }, focusRing(colors, focused)]}
    >
      <DateBlock date={e.date} />
      <View style={styles.grow}>
        <AppText weight="bold" color="heading" numberOfLines={2}>
          {e.title}
        </AppText>
        {meta ? (
          <AppText variant="small" color="textSecondary" numberOfLines={2}>
            {meta}
          </AppText>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.textSecondary} />
    </WebPressable>
  );
}

function EventsPanel({ events, onOpen, title }: { events: readonly EventView[]; onOpen: (id: string) => void; title: string }) {
  const { t } = useTranslation();
  return (
    <Panel padding={20} style={styles.sideStack}>
      <AppText variant="subtitle" display color="heading" accessibilityRole="header">
        {title}
      </AppText>
      {events.length === 0 ? (
        <AppText variant="small" color="textSecondary">
          {t('web.parivar.noEventsAside')}
        </AppText>
      ) : (
        events.map((e) => <EventRow key={e.id} e={e} onOpen={() => onOpen(e.id)} />)
      )}
    </Panel>
  );
}

function SevaCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const enabled = useModuleEnabled('seva');
  if (!enabled) return null;
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={`${t('ui.pvTileSeva')}. ${t('ui.pvTileSevaSub')}`}
      onPress={() => router.push('/seva' as never)}
      style={({ hovered, focused }) => [styles.sevaCard, { backgroundColor: hovered ? colors.accentSoft : colors.primarySoft }, focusRing(colors, focused)]}
    >
      <HeartHandshake size={26} color={colors.primary} />
      <View style={styles.grow}>
        <AppText weight="bold" color="heading">
          {t('ui.pvTileSeva')}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {t('ui.pvTileSevaSub')}
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.primary} />
    </WebPressable>
  );
}

/** Browser Parivar: a community hub with a filter bar and tabs on the left and the upcoming events beside them. */
export function ParivarWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isWide, isMobile, isTablet } = useBreakpoint();
  const { communities, events, joins, loaded } = useParivarData();
  const [tab, setTab] = useState<Tab>('discover');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');

  const cities = useMemo(() => citiesOf(communities), [communities]);
  const filtered = filterCommunities(communities, query, city);
  const mine = filtered.filter((c) => joins.chosen.has(c.id));
  const cityIds = new Set(filtered.map((c) => c.id));
  const shownEvents = events.filter((e) => (city === '' && query === '') || cityIds.has(e.communityId));
  const openCommunity = (id: string) => router.push({ pathname: '/community/[id]', params: { id } } as never);
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } } as never);
  const list = tab === 'mine' ? mine : filtered;
  const cols = isMobile ? 1 : isWide ? 2 : 2;
  const image = artwork('parivarHero') ?? artwork('homeHero');

  const mainColumn = (
    <View style={styles.main}>
      <View style={styles.filters}>
        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={18} color={colors.primary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('ui.parivarSearch')}
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel={t('ui.parivarSearch')}
            style={[styles.input, { color: colors.text }, { outlineStyle: 'none' } as never]}
          />
        </View>
        {cities.length > 0 ? (
          <View role="group" aria-label={t('ui.parivarCity')} style={styles.chips}>
            <Chip label={t('ui.parivarAllCities')} on={city === ''} onPress={() => setCity('')} />
            {cities.map((c) => (
              <Chip key={c} label={c} on={city === c} onPress={() => setCity(city === c ? '' : c)} />
            ))}
          </View>
        ) : null}
      </View>
      <WebTabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'discover', label: t('ui.parivarDiscover'), count: filtered.length },
          { key: 'mine', label: t('ui.parivarMine'), count: mine.length },
          { key: 'events', label: t('ui.eventsTitle'), count: shownEvents.length },
        ]}
      />
      {!loaded ? (
        <Grid columns={cols} gap={20}>
          <SkeletonLoader height={150} borderRadius={24} />
          <SkeletonLoader height={150} borderRadius={24} />
        </Grid>
      ) : tab === 'events' ? (
        shownEvents.length === 0 ? (
          <WebEmpty icon={Calendar} title={t('ui.noEvents')} />
        ) : (
          <Panel padding={12} style={styles.sideStack}>
            {shownEvents.map((e) => (
              <EventRow key={e.id} e={e} onOpen={() => openEvent(e.id)} />
            ))}
          </Panel>
        )
      ) : list.length === 0 ? (
        tab === 'mine' ? (
          <WebEmpty icon={Users} title={t('ui.parivarMineEmpty')} body={t('ui.parivarMineEmptyBody')} actionLabel={t('ui.parivarDiscover')} onAction={() => setTab('discover')} />
        ) : communities.length === 0 ? (
          <WebEmpty icon={Users} title={t('web.parivar.emptyTitle')} body={t('web.parivar.emptyBody')} />
        ) : (
          <WebEmpty icon={Search} title={t('ui.parivarNoMatch')} actionLabel={t('ui.clearSearch')} onAction={() => { setQuery(''); setCity(''); }} />
        )
      ) : (
        <Grid columns={cols} gap={20}>
          {list.map((c) => (
            <CommunityTile key={c.id} c={c} joined={joins.chosen.has(c.id)} onOpen={() => openCommunity(c.id)} onToggle={() => void joins.toggle(c.id)} />
          ))}
        </Grid>
      )}
    </View>
  );

  const side = (
    <View style={[styles.side, isWide ? { width: 360 } : null]}>
      <EventsPanel events={events.slice(0, 4)} onOpen={openEvent} title={t('web.parivar.eventsAside')} />
      <SevaCard />
    </View>
  );

  return (
    <WebPage>
      <WebHero
        image={image}
        kicker={t('web.parivar.kicker')}
        title={t('ui.parivarHeroTitle')}
        body={t('ui.pvSub')}
        minHeight={isMobile ? 340 : 380}
        actions={
          <>
            <WebButton kind="gold" icon={Users} label={t('ui.pvTileGroups')} onPress={() => setTab('mine')} />
            <WebButton kind="glass" icon={Calendar} label={t('ui.pvTileEvents')} onPress={() => setTab('events')} />
          </>
        }
      />
      <View style={styles.section}>
        <SectionHead
          kicker={t('web.parivar.kicker')}
          title={t('ui.parivarNear')}
          subtitle={loaded ? t('web.parivar.count', { count: communities.length }) : undefined}
        />
        <View style={[styles.layout, isWide ? { flexDirection: 'row' } : null, isTablet ? null : null]}>
          {mainColumn}
          {side}
        </View>
      </View>
    </WebPage>
  );
}

/** Browser community page: header panel, About / Events tabs, and a side column with the join control and other groups in the city. */
export function CommunityWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { communities, events, joins, loaded } = useParivarData();
  const [tab, setTab] = useState<'about' | 'events'>('about');
  const c = communities.find((x) => x.id === id);
  const mine = events.filter((e) => e.communityId === id);
  const joined = id ? joins.chosen.has(id) : false;
  const pic = artwork('tile.parivar');
  const siblings = c ? communities.filter((x) => x.city === c.city && x.id !== c.id && c.city !== '').slice(0, 4) : [];
  const openEvent = (eid: string) => router.push({ pathname: '/event/[id]', params: { id: eid } } as never);

  return (
    <WebPage>
      <View style={styles.section}>
        <WebPressable
          accessibilityRole="link"
          accessibilityLabel={t('web.parivar.allGroups')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/parivar' as never))}
          style={({ hovered, focused }) => [styles.back, hovered && { backgroundColor: colors.primarySoft }, focusRing(colors, focused)]}
        >
          <ChevronRight size={16} color={colors.primary} style={{ transform: [{ rotate: '180deg' }] }} />
          <AppText variant="small" weight="semibold" color="primary">
            {t('web.parivar.allGroups')}
          </AppText>
        </WebPressable>
        {!loaded ? (
          <SkeletonLoader height={220} borderRadius={28} />
        ) : !c ? (
          <WebEmpty icon={Users} title={t('ui.parivarNotFound')} actionLabel={t('web.parivar.allGroups')} onAction={() => router.replace('/parivar' as never)} />
        ) : (
          <View style={[styles.layout, isWide ? { flexDirection: 'row' } : null]}>
            <View style={styles.main}>
              <Panel padding={isMobile ? 20 : 32} style={styles.headPanel}>
                <View style={[styles.cover, { backgroundColor: colors.accentSoft }]}>
                  {pic ? <Image source={pic} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /> : <Art name="tulsi" width={110} />}
                </View>
                <View style={styles.grow}>
                  {c.city ? (
                    <View style={styles.cityLine}>
                      <MapPin size={15} color={colors.primary} />
                      <AppText variant="small" weight="semibold" color="primary">
                        {c.city}
                      </AppText>
                    </View>
                  ) : null}
                  <AppText display variant="headline" color="heading" accessibilityRole="header">
                    {c.name}
                  </AppText>
                </View>
              </Panel>
              <WebTabs
                value={tab}
                onChange={setTab}
                items={[
                  { key: 'about', label: t('web.parivar.about') },
                  { key: 'events', label: t('ui.parivarUpcoming'), count: mine.length },
                ]}
              />
              {tab === 'about' ? (
                <Panel padding={isMobile ? 20 : 28}>
                  <AppText serif color={c.about ? 'text' : 'textSecondary'}>
                    {c.about || t('web.parivar.noAbout')}
                  </AppText>
                </Panel>
              ) : mine.length === 0 ? (
                <WebEmpty icon={Calendar} title={t('ui.noEvents')} />
              ) : (
                <Panel padding={12} style={styles.sideStack}>
                  {mine.map((e) => (
                    <EventRow key={e.id} e={e} onOpen={() => openEvent(e.id)} />
                  ))}
                </Panel>
              )}
            </View>
            <View style={[styles.side, isWide ? { width: 360 } : null]}>
              <Panel padding={20} style={styles.sideStack}>
                <AppText variant="subtitle" display color="heading" accessibilityRole="header">
                  {joined ? t('ui.parivarJoined') : t('ui.parivarJoin')}
                </AppText>
                <JoinButton joined={joined} onToggle={() => void joins.toggle(c.id)} name={c.name} />
                <AppText variant="caption" color="textSecondary">
                  {t('ui.parivarLocalOnly')}
                </AppText>
              </Panel>
              {siblings.length > 0 ? (
                <Panel padding={20} style={styles.sideStack}>
                  <AppText variant="subtitle" display color="heading" accessibilityRole="header">
                    {t('web.parivar.moreIn', { city: c.city })}
                  </AppText>
                  {siblings.map((s) => (
                    <WebPressable
                      key={s.id}
                      accessibilityRole="link"
                      accessibilityLabel={s.name}
                      onPress={() => router.push({ pathname: '/community/[id]', params: { id: s.id } } as never)}
                      style={({ hovered, focused }) => [styles.eventRow, hovered && { backgroundColor: colors.primarySoft }, focusRing(colors, focused)]}
                    >
                      <Users size={18} color={colors.primary} />
                      <AppText style={styles.grow} numberOfLines={2}>
                        {s.name}
                      </AppText>
                      <ChevronRight size={16} color={colors.textSecondary} />
                    </WebPressable>
                  ))}
                </Panel>
              ) : null}
            </View>
          </View>
        )}
      </View>
    </WebPage>
  );
}

const styles = StyleSheet.create({
  section: { gap: 24 },
  layout: { gap: 28, alignItems: 'flex-start' },
  main: { flex: 1, minWidth: 0, width: '100%', gap: 20 },
  side: { gap: 20, width: '100%' },
  sideStack: { gap: 6 },
  filters: { gap: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1 },
  input: { flex: 1, fontSize: 15, minHeight: 44 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 38, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', cursor: 'pointer' as never },
  join: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, minWidth: 92, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 999, alignSelf: 'flex-start', cursor: 'pointer' as never },
  tile: { overflow: 'hidden' },
  tileMain: { flexDirection: 'row', gap: 14, padding: 20, alignItems: 'flex-start', cursor: 'pointer' as never },
  tileFoot: { paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  avatar: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cityLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  grow: { flex: 1, gap: 3, minWidth: 0 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 16, cursor: 'pointer' as never },
  sevaCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 20, cursor: 'pointer' as never },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, alignSelf: 'flex-start', cursor: 'pointer' as never },
  headPanel: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignItems: 'center' },
  cover: { width: 160, height: 120, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
