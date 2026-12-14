import { str } from '@/features/atlas/strings';
import { TownAtlasPlaces } from '@/features/atlas/TownAtlasPlaces';
import { randomUUID } from 'expo-crypto';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ChevronRight, MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { SearchField } from '@/components/discovery';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState } from '@/components/States';
import { TownArt } from '@/components/TownArt';
import { useToast } from '@/components/Toast';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { identityRepository } from '@/core/identity/identity-repository';
import { BRIJ_STATES, BRIJ_TOWNS, templeName, townById, townName, type BrijTown, type Temple } from '@/core/presence/braj-towns';
import { findTemple, placeArt, templeKey, townArt } from '@/core/presence/place-art';
import { REGIONS, sameRegion } from '@/core/presence/regions';
import { regionLabel } from '@/core/presence/presence-service';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { addVisit, listVisits, type Visit } from '@/features/passport/visits-sql';
import { usePresenceSummary } from './PresenceScreens';
import { Chip, PlaceRow, RoundBack, TownRow, secondName, stateLabel } from './town-ui';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';

const log = createLogger('town-screens');

/* ------------------------------------------------------------------ shared pieces */

export interface PlaceItem {
  readonly key: string;
  readonly temple: Temple;
  /** Set when the place comes from the place library (opens the Passport place page). */
  readonly libraryId?: string;
}

/** The places of one town: the built-in names plus any place of that town in the library (samples only in preview builds). */
export function useTownPlaces(town: BrijTown | undefined): PlaceItem[] {
  const { language } = useTheme();
  const places = useContentList('place');
  const showSamples = previewFeaturesEnabled();
  return useMemo(() => {
    if (!town) return [];
    const out: PlaceItem[] = town.temples.map((temple) => ({ key: `${town.id}:${temple.en}`, temple }));
    for (const p of places.items) {
      if (!(showSamples || !p.sample) || !sameRegion(String(p.data.region ?? ''), town.id)) continue;
      const nameEn = String(p.data.name_en ?? '').trim();
      if (nameEn !== '' && out.some((o) => o.temple.en.toLowerCase() === nameEn.toLowerCase())) continue;
      const local = pickLocalized(p.data, 'name', language);
      out.push({ key: p.id, libraryId: p.id, temple: { en: nameEn || local, hi: local } });
    }
    return out;
  }, [places.items, town, language, showSamples]);
}

export function useOpenPlace(town: BrijTown | undefined) {
  const router = useRouter();
  return (item: PlaceItem) => {
    if (item.libraryId) router.push({ pathname: '/passport/place', params: { id: item.libraryId } } as never);
    else if (town) router.push({ pathname: '/temple', params: { town: town.id, name: item.temple.en } } as never);
  };
}

/** The dark brand card with a painted town on the right (Brij Towns page). */
function TownsHero({ title, line }: { title: string; line: string }) {
  const { theme } = useTheme();
  const deep = theme.gradients.brand[0];
  return (
    <View style={styles.hero}>
      <LinearGradient colors={[deep, theme.gradients.brand[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.heroArt}>
        <TownArt art={{ kind: 'dome', palette: 'saffron' }} style={StyleSheet.absoluteFill} />
      </View>
      <LinearGradient
        colors={[deep, withAlpha(deep, 0.86), withAlpha(deep, 0)]}
        locations={[0.3, 0.5, 0.85]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View pointerEvents="none" style={styles.heroFrame} />
      <View style={styles.heroText}>
        <AppText variant="title" display color="onHero" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="small" roboto color="onHero">
          {line}
        </AppText>
      </View>
    </View>
  );
}

/** Full-width painted top of a page; fades into the page colour at the bottom. */
function HeroPicture({ art, height, children }: { art: ReturnType<typeof placeArt>; height: number; children?: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const total = height + insets.top;
  return (
    <View style={{ height: total }}>
      <TownArt art={art} birds style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={[withAlpha(colors.background, 0), withAlpha(colors.background, 0.55), colors.background]}
        locations={[0.35, 0.75, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={[styles.heroTop, { top: insets.top + 8 }]}>{children}</View>
    </View>
  );
}

/* ------------------------------------------------------------------ Brij Towns */

/** Shows a long list in small steps (a few rows each frame) so opening the page never freezes the screen. */
function useProgressive(total: number, step = 8): number {
  const [shown, setShown] = useState(step);
  useEffect(() => {
    if (shown >= total) return undefined;
    const id = setTimeout(() => setShown((n) => n + step), 60);
    return () => clearTimeout(id);
  }, [shown, total, step]);
  return Math.min(shown, total);
}

type StateFilter = 'all' | (typeof BRIJ_STATES)[number];

/** All 44 towns and cities of Brij, with a search and a state filter; opening one shows its places. */
export function BrijTownsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { summary } = usePresenceSummary();
  const here = summary?.enabled ? summary.region : null;
  const [state, setState] = useState<StateFilter>('all');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const shown = BRIJ_TOWNS.filter(
    (town) =>
      (state === 'all' || town.state === state) &&
      (q === '' || `${town.en} ${town.hi} ${town.gu}`.toLowerCase().includes(q)),
  );
  const visible = useProgressive(shown.length);
  const filters: { key: StateFilter; label: string; count: number }[] = [
    { key: 'all', label: t('presence.filterAll'), count: BRIJ_TOWNS.length },
    ...BRIJ_STATES.map((s) => ({ key: s as StateFilter, label: stateLabel(t, s), count: BRIJ_TOWNS.filter((x) => x.state === s).length })),
  ];

  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <View style={styles.titleRow}>
        <RoundBack />
        <AppText variant="title" display accessibilityRole="header" style={styles.grow} numberOfLines={2}>
          {t('presence.townsTitle')}
        </AppText>
      </View>
      <TownsHero title={t('presence.heroTitle')} line={t('presence.heroLine')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {filters.map((f) => {
          const on = state === f.key;
          return (
            <PressableScale
              key={f.key}
              onPress={() => setState(f.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${f.label}, ${f.count}`}
              style={[styles.filter, { backgroundColor: on ? colors.primary : colors.primarySoft }]}
            >
              <AppText variant="small" roboto weight="medium" maxScale={1.2} style={{ color: on ? colors.onPrimary : colors.text }}>
                {f.label}
              </AppText>
              <AppText variant="caption" roboto maxScale={1.2} style={{ color: on ? colors.onPrimary : colors.textSecondary }}>
                {f.count}
              </AppText>
            </PressableScale>
          );
        })}
      </ScrollView>
      <SearchField pill value={query} onChangeText={setQuery} placeholder={t('presence.searchTown')} clearLabel={t('ui.clearSearch')} />
      {shown.length === 0 ? (
        <AppText color="textSecondary">{t('presence.noTownFound')}</AppText>
      ) : (
        <View style={styles.list}>
          {shown.slice(0, visible).map((town) => (
            <TownRow
              key={town.id}
              town={town}
              here={here !== null && sameRegion(here, town.id)}
              onPress={() => router.push({ pathname: '/town', params: { id: town.id } } as never)}
            />
          ))}
        </View>
      )}
      <AppText variant="small" color="textSecondary">
        {t('presence.namesNote')}
      </AppText>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ one town */

export function TownScreen() {
  const { t } = useTranslation();
  const { language } = useTheme();
  const { summary } = usePresenceSummary();
  const params = useLocalSearchParams<{ id?: string }>();
  const town = townById(params.id);
  const items = useTownPlaces(town);
  const open = useOpenPlace(town);

  if (!town) {
    return (
      <AppScreen edges={['top', 'bottom']} gap={14}>
        <RoundBack />
        <EmptyState art="templeArch" title={t('ui.passportNotFound')} body="" />
      </AppScreen>
    );
  }
  const name = townName(town, language);
  const here = summary?.enabled === true && sameRegion(summary.region, town.id);
  return (
    <AppScreen padded={false} edges={['bottom']}>
      <HeroPicture art={townArt(town)} height={210}>
        <RoundBack onDark />
      </HeroPicture>
      <View style={styles.sheet}>
        <View style={styles.nameRow}>
          <AppText variant="headline" display accessibilityRole="header" style={styles.nameText}>
            {name}
          </AppText>
          <AppText variant="bodyLarge" roboto color="primary" weight="medium">
            {secondName(language, town.hi, town.en)}
          </AppText>
        </View>
        <View style={styles.chips}>
          <Chip icon={<MapPin size={14} color="#6B1D28" strokeWidth={2} />} label={stateLabel(t, town.state)} />
          {items.length > 0 ? <Chip label={t('presence.placesCount', { count: items.length })} /> : null}
          {here ? <Chip tone="here" label={t('presence.youAreHere')} /> : null}
        </View>
        <TownAtlasPlaces townId={town.id} title={str('sacredPlaces', language)} />
        {items.length > 0 ? (
          <>
            <AppText variant="subtitle" display accessibilityRole="header">
              {t('presence.placesIn', { town: name })}
            </AppText>
            <View style={styles.list}>
              {items.map((item) => (
                <PlaceRow key={item.key} temple={item.temple} onPress={() => open(item)} />
              ))}
            </View>
            <AppText variant="small" color="textSecondary">
              {t('presence.namesNote')}
            </AppText>
          </>
        ) : (
          <AppText color="textSecondary">{t('presence.noTemplesYet')}</AppText>
        )}
      </View>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ near you */

/** A place as a tile of a two-column grid. */
function PlaceTile({ temple, onPress }: { temple: Temple; onPress: () => void }) {
  const { colors, language } = useTheme();
  const name = templeName(temple, language);
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={name} style={[styles.tile, { backgroundColor: colors.card }]}>
      <View style={styles.tilePic}>
        <TownArt art={placeArt(temple.en)} style={StyleSheet.absoluteFill} />
      </View>
      <AppText variant="small" display weight="bold" numberOfLines={3} maxScale={1.2} style={styles.tileName}>
        {name}
      </AppText>
    </PressableScale>
  );
}

/**
 * Near you: the places of the town the person is in (from always-on location). When it is off, or the person is
 * not in one of the towns the app can recognise, it says so and points to the settings or to the Brij Towns.
 */
export function NearbyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const { summary } = usePresenceSummary();
  const town = summary?.enabled ? townById(summary.region) : undefined;
  const items = useTownPlaces(town);
  const open = useOpenPlace(town);
  const towns = REGIONS.map((r) => regionLabel(r.id)).join(', ');

  if (!town) {
    return (
      <AppScreen edges={['top', 'bottom']} gap={14}>
        <View style={styles.titleRow}>
          <RoundBack />
          <AppText variant="title" display accessibilityRole="header" style={styles.grow}>
            {t('presence.nearbyTitle')}
          </AppText>
        </View>
        {summary && !summary.enabled ? (
          <>
            <AppText color="textSecondary">{t('presence.off')}</AppText>
            <PrimaryButton label={t('presence.turnOn')} onPress={() => router.push('/settings/location-tracking' as never)} />
          </>
        ) : summary ? (
          <AppText color="textSecondary">{t('presence.outside', { towns })}</AppText>
        ) : null}
        <SeeAllTowns />
      </AppScreen>
    );
  }
  const name = townName(town, language);
  return (
    <AppScreen padded={false} edges={['bottom']}>
      <HeroPicture art={townArt(town)} height={160}>
        <RoundBack onDark />
        <View style={styles.live}>
          <View style={styles.liveDot} />
          <AppText variant="caption" roboto weight="medium" color="onHero" maxScale={1.2}>
            {t('presence.locationOn')}
          </AppText>
        </View>
      </HeroPicture>
      <View style={styles.sheet}>
        <AppText variant="small" roboto color="textSecondary">
          {t('presence.nearbyTitle')}
        </AppText>
        <View style={styles.nameRow}>
          <AppText variant="headline" display accessibilityRole="header" color="primary" style={styles.nameText}>
            {name}
          </AppText>
          <AppText variant="bodyLarge" roboto color="primary" weight="medium">
            {secondName(language, town.hi, town.en)}
          </AppText>
        </View>
        <AppText variant="small" roboto color="textSecondary">
          {t('presence.nearIntro', { town: name })}
        </AppText>
        {items.length > 0 ? (
          <>
            <View style={styles.grid}>
              {items.map((item) => (
                <PlaceTile key={item.key} temple={item.temple} onPress={() => open(item)} />
              ))}
            </View>
            <AppText variant="small" color="textSecondary">
              {t('presence.namesNote')}
            </AppText>
          </>
        ) : (
          <AppText color="textSecondary">{t('presence.noPlaces', { town: name })}</AppText>
        )}
        <SeeAllTowns />
      </View>
    </AppScreen>
  );
}

function SeeAllTowns() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <PressableScale
      onPress={() => router.push('/brij-towns' as never)}
      accessibilityRole="button"
      accessibilityLabel={t('presence.seeAllTowns')}
      style={[styles.pillLink, { backgroundColor: colors.primarySoft }]}
    >
      <AppText variant="small" roboto weight="medium" color="primary" style={styles.grow}>
        {t('presence.seeAllTowns')}
      </AppText>
      <ChevronRight size={18} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ one place */

const nowMs = () => Date.now();

/** This person's self-recorded visits of one place of the list, re-read whenever the page comes into focus. */
function useVisitsOf(key: string): { visits: Visit[]; reload: () => Promise<void> } {
  const [visits, setVisits] = useState<Visit[]>([]);
  const reload = useCallback(async () => {
    if (key === '') return;
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setVisits((await listVisits(db, owner.id, 500)).filter((v) => v.placeId === key));
    } catch (error) {
      log.warn('could not read visits', error);
    }
  }, [key]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { visits, reload };
}


/**
 * A place of the built-in list. "I visited" records a self-recorded visit in the Passport; it is a personal
 * memory, never proof of presence (the same as for places of the library).
 */
export function TempleScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors, language } = useTheme();
  const params = useLocalSearchParams<{ town?: string; name?: string }>();
  const found = findTemple(params.town ?? '', params.name ?? '');
  const key = found ? templeKey(found.town.id, found.temple.en) : '';
  const { visits, reload } = useVisitsOf(key);
  const [busy, setBusy] = useState(false);

  if (!found) {
    return (
      <AppScreen edges={['top', 'bottom']} gap={14}>
        <RoundBack />
        <EmptyState art="templeArch" title={t('ui.passportNotFound')} body="" />
      </AppScreen>
    );
  }
  const { town, temple } = found;
  const name = templeName(temple, language);
  const townLabel = townName(town, language);

  const markVisited = async () => {
    setBusy(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const today = localDateOf(nowMs(), deviceTimeZone());
      const result = await addVisit(
        db,
        owner.id,
        { id: randomUUID(), placeName: temple.en, visitedOn: today, note: '', placeId: key },
        new Date().toISOString(),
        today,
      );
      if (!result.ok) toast.show(t('ui.visitSaveFailed'), 'error');
      else toast.show(t('ui.visitSaved'), 'success');
      await reload();
    } catch (error) {
      log.warn('could not save the visit', error);
      toast.show(t('ui.visitSaveFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen padded={false} edges={['bottom']}>
      <HeroPicture art={placeArt(temple.en)} height={220}>
        <RoundBack onDark />
      </HeroPicture>
      <View style={styles.sheet}>
        <View style={styles.chips}>
          <Chip icon={<MapPin size={14} color={colors.primary} strokeWidth={2} />} label={townLabel} />
          <Chip label={stateLabel(t, town.state)} />
        </View>
        <AppText variant="headline" display accessibilityRole="header">
          {name}
        </AppText>
        <AppText variant="bodyLarge" roboto color="primary" weight="medium">
          {secondName(language, temple.hi, temple.en)}
        </AppText>
        <PrimaryButton label={t('ui.placeIVisited')} loading={busy} onPress={() => void markVisited()} />
        <AppText variant="small" color="textSecondary" align="center">
          {t('ui.passportDisclaimer')}
        </AppText>
        <AppText variant="subtitle" display accessibilityRole="header" style={styles.gap}>
          {t('ui.passportVisitsHere')}
        </AppText>
        <View style={[styles.visitCard, { backgroundColor: colors.card }]}>
          <View style={[styles.visitIcon, { backgroundColor: colors.primarySoft }]}>
            <CalendarDays size={22} color={colors.primary} strokeWidth={2} />
          </View>
          <View style={styles.grow}>
            {visits.length === 0 ? (
              <AppText variant="small" color="textSecondary">
                {t('ui.visitsEmpty')}
              </AppText>
            ) : (
              visits.map((v) => (
                <AppText key={v.id} variant="small" color="textSecondary">
                  {`${v.visitedOn} · ${t('ui.visitSelfRecorded')}`}
                </AppText>
              ))
            )}
          </View>
        </View>
        {town.temples.length > 1 ? (
          <PressableScale
            onPress={() => router.push({ pathname: '/town', params: { id: town.id } } as never)}
            accessibilityRole="button"
            accessibilityLabel={t('presence.morePlaces', { town: townLabel })}
            style={[styles.pillLink, { backgroundColor: colors.primarySoft }]}
          >
            <AppText variant="small" roboto weight="medium" color="primary" style={styles.grow}>
              {t('presence.morePlaces', { town: townLabel })}
            </AppText>
            <ChevronRight size={18} color={colors.text} strokeWidth={2} />
          </PressableScale>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hero: { height: 138, borderRadius: 22, overflow: 'hidden', justifyContent: 'center' },
  heroArt: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '66%' },
  heroFrame: { position: 'absolute', top: 6, left: 6, right: 6, bottom: 6, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(230,200,133,0.7)' },
  heroText: { paddingHorizontal: 22, paddingVertical: 16, gap: spacing.sm, maxWidth: '62%' },
  heroTop: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filters: { gap: spacing.sm, paddingRight: spacing.lg },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 16, borderRadius: radius.pill },
  list: { gap: spacing.sm + 2 },
  sheet: { paddingHorizontal: 20, paddingBottom: 24, gap: 14, marginTop: -34 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.sm },
  nameText: { flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  tile: { width: '48%', borderRadius: 16, overflow: 'hidden', paddingBottom: 10 },
  tilePic: { height: 92 },
  tileName: { paddingHorizontal: 12, paddingTop: 8 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: 'rgba(48,37,32,0.62)' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6FD3A4' },
  pillLink: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 18, borderRadius: radius.pill },
  gap: { marginTop: spacing.xs },
  visitCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18 },
  visitIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});
