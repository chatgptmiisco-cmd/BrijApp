import * as Location from 'expo-location';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, LocateFixed, MapPin, Route as RouteIcon, SearchX } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/discovery';
import { TownArt } from '@/components/TownArt';
import { useToast } from '@/components/Toast';
import { identityRepository } from '@/core/identity/identity-repository';
import { BRIJ_STATES, BRIJ_TOWNS, templeName, townById, townName, type BrijTown } from '@/core/presence/braj-towns';
import { findTemple, nearbyPlaces, placeArt, templeKey, townDistanceKm } from '@/core/presence/place-art';
import { regionAt, sameRegion } from '@/core/presence/regions';
import { routeName, routeOfTown } from '@/core/presence/routes';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { addVisit } from '@/features/passport/visits-sql';
import { localDateOf } from '@/features/sankalp/dates';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { townPhoto } from '@/web/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { Arch } from '@/web/ui/Arch';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { TownPicture } from '@/web/ui/TownPicture';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebHero } from '@/web/ui/WebHero';
import { WebMapPanel, type MapPoint } from '@/web/ui/WebMapPanel';
import { WebPage } from '@/web/ui/WebPage';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { Crumbs, Fact, InfoPanel, LinkRow, PlaceCard, Pills, SaveButton, TownCard, templeHref, townHref } from './PresenceWebParts';
import { usePresenceSummary } from './PresenceScreens';
import { useOpenPlace, useTownPlaces, useVisitsOf } from './TownScreens';
import { secondName, stateLabel } from './town-ui';
import { useFavourites } from './use-favourites';

const log = createLogger('town-web');
const PAGE = 12;
const SIDE = 380;
const nowMs = () => Date.now();

type StateFilter = 'all' | (typeof BRIJ_STATES)[number];

/** Main column plus a side column: side by side on desktop, stacked below it. */
function Split({ main, side, sideFirst }: { main: ReactNode; side: ReactNode; sideFirst?: boolean }) {
  const { isWide } = useBreakpoint();
  if (!isWide) {
    return (
      <View style={styles.stack}>
        {sideFirst ? side : null}
        {main}
        {sideFirst ? null : side}
      </View>
    );
  }
  return (
    <View style={styles.split}>
      <View style={styles.main}>{main}</View>
      <View style={[styles.side, STICKY]}>{side}</View>
    </View>
  );
}

const STICKY = { position: 'sticky', top: 24 } as never;

function mapHeightFor(vh: number, isMobile: boolean): number {
  return isMobile ? 280 : Math.max(380, Math.min(620, vh - 220));
}

function townPoints(towns: readonly BrijTown[], activeId?: string | null): MapPoint[] {
  return towns.flatMap((town) => (town.centre ? [{ id: town.id, lon: town.centre.longitude, lat: town.centre.latitude, active: !!activeId && sameRegion(activeId, town.id) }] : []));
}

/** Translucent pills laid over the hero picture. */
function HeroChips({ labels }: { labels: readonly string[] }) {
  return (
    <View style={styles.heroChips}>
      {labels.map((label) => (
        <View key={label} style={styles.heroChip}>
          <AppText variant="small" weight="semibold" style={{ color: '#FFFFFF' }}>
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function MapBlock({ title, hint, points, height, onSelect, label, unavailable }: { title: string; hint?: string; points: readonly MapPoint[]; height: number; onSelect?: (id: string) => void; label: string; unavailable: string }) {
  return (
    <InfoPanel title={title} padding={16}>
      <WebMapPanel points={points} height={height} onSelect={onSelect} label={label} unavailable={unavailable} />
      {hint ? (
        <AppText variant="small" color="textSecondary">
          {hint}
        </AppText>
      ) : null}
    </InfoPanel>
  );
}

/* ------------------------------------------------------------------ Brij Towns */

/**
 * All the towns of Brij: a search and a state filter over a grid of picture cards, with a map beside them (desktop) or above them
 * (tablet and phone). Opening a card opens that town; so does selecting its dot on the map. Same list and filters as the phone.
 */
export function BrijTownsWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isMobile, isTablet, height } = useBreakpoint();
  const { summary } = usePresenceSummary();
  const here = summary?.enabled ? summary.region : null;
  const [state, setState] = useState<StateFilter>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => BRIJ_TOWNS.filter((town) => (state === 'all' || town.state === state) && (q === '' || `${town.en} ${town.hi} ${town.gu}`.toLowerCase().includes(q))),
    [state, q],
  );
  const points = useMemo(() => townPoints(shown, here), [shown, here]);
  const filters = [
    { value: 'all' as StateFilter, label: t('presence.filterAll'), count: BRIJ_TOWNS.length },
    ...BRIJ_STATES.map((s) => ({ value: s as StateFilter, label: stateLabel(t, s), count: BRIJ_TOWNS.filter((x) => x.state === s).length })),
  ];
  const open = (id: string) => router.push({ pathname: '/town', params: { id } } as never);
  const visible = shown.slice(0, limit);
  const gap = isMobile ? 16 : 24;

  const list = (
    <View style={styles.listCol}>
      <View style={styles.toolbar}>
        <SearchField pill value={query} onChangeText={(v) => { setQuery(v); setLimit(PAGE); }} placeholder={t('web.explore.searchTowns')} clearLabel={t('ui.clearSearch')} />
        <Pills label={t('presence.filterTowns')} value={state} onChange={(v) => { setState(v); setLimit(PAGE); }} options={filters} />
        <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
          {t('web.explore.townsShown', { count: shown.length, total: BRIJ_TOWNS.length })}
        </AppText>
      </View>
      {shown.length === 0 ? (
        <WebEmpty
          icon={SearchX}
          title={t('presence.noTownFound')}
          actionLabel={t('web.explore.clearFilters')}
          onAction={() => {
            setQuery('');
            setState('all');
          }}
        />
      ) : (
        <>
          <Grid columns={isMobile ? 1 : 2} gap={gap}>
            {visible.map((town) => (
              <TownCard key={town.id} town={town} height={isMobile ? 210 : 250} here={here !== null && sameRegion(here, town.id)} onPress={() => open(town.id)} />
            ))}
          </Grid>
          {limit < shown.length ? (
            <View style={styles.centre}>
              <WebButton kind="quiet" label={t('web.explore.showMore')} onPress={() => setLimit((n) => n + PAGE)} />
            </View>
          ) : null}
        </>
      )}
      <AppText variant="small" color="textSecondary">
        {t('presence.namesNote')}
      </AppText>
    </View>
  );
  const map = (
    <MapBlock
      title={t('web.explore.mapTitle')}
      hint={t('web.explore.mapHint')}
      points={points}
      height={mapHeightFor(height, isMobile)}
      onSelect={open}
      label={t('web.explore.mapLabel')}
      unavailable={t('web.explore.mapUnavailable')}
    />
  );

  return (
    <WebPage>
      <WebHero
        minHeight={isMobile ? 300 : 360}
        kicker={t('nav.explore')}
        title={t('presence.heroTitle')}
        body={t('presence.heroLine')}
        art={
          <Arch width={150} height={190}>
            <TownArt art={{ kind: 'dome', palette: 'saffron' }} style={StyleSheet.absoluteFill} />
          </Arch>
        }
        actions={<WebButton kind="glass" icon={LocateFixed} label={t('presence.nearbyTitle')} onPress={() => router.push('/nearby' as never)} />}
      />
      <Reveal>
        <Crumbs label={t('web.explore.crumbs')} items={[{ label: t('nav.explore'), href: '/explore' }, { label: t('presence.townsTitle') }]} />
      </Reveal>
      <Split main={list} side={map} sideFirst={isTablet} />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ one town */

export function TownWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const { isMobile } = useBreakpoint();
  const { summary } = usePresenceSummary();
  const yatraOn = useModuleEnabled('yatra');
  const params = useLocalSearchParams<{ id?: string }>();
  const town = townById(params.id);
  const items = useTownPlaces(town);
  const open = useOpenPlace(town);

  const neighbours = useMemo(() => {
    if (!town) return [];
    return BRIJ_TOWNS.flatMap((other) => {
      if (other.id === town.id) return [];
      const km = townDistanceKm(town, other);
      return km === null ? [] : [{ town: other, km }];
    })
      .sort((a, b) => a.km - b.km)
      .slice(0, 4);
  }, [town]);

  if (!town) {
    return (
      <WebPage maxWidth={760}>
        <WebEmpty icon={MapPin} title={t('ui.passportNotFound')} actionLabel={t('presence.seeAllTowns')} onAction={() => router.replace('/brij-towns' as never)} />
      </WebPage>
    );
  }
  const name = townName(town, language);
  const here = summary?.enabled === true && sameRegion(summary.region, town.id);
  const route = routeOfTown(town.id);
  const photo = townPhoto(town);
  const gap = isMobile ? 16 : 24;
  const chips = [stateLabel(t, town.state), ...(items.length > 0 ? [t('presence.placesCount', { count: items.length })] : []), ...(here ? [t('presence.youAreHere')] : [])];

  const main = (
    <View style={styles.listCol}>
      {items.length > 0 ? (
        <>
          <SectionHead kicker={stateLabel(t, town.state)} title={t('presence.placesIn', { town: name })} />
          <Grid columns={isMobile ? 1 : 2} gap={gap}>
            {items.map((item) => (
              <PlaceCard key={item.key} temple={item.temple} height={isMobile ? 190 : 210} onPress={() => open(item)} />
            ))}
          </Grid>
          <AppText variant="small" color="textSecondary">
            {t('presence.namesNote')}
          </AppText>
        </>
      ) : (
        <WebEmpty icon={MapPin} title={t('presence.noTemplesYet')} actionLabel={t('presence.seeAllTowns')} onAction={() => router.push('/brij-towns' as never)} />
      )}
    </View>
  );
  const side = (
    <View style={styles.sideStack}>
      <InfoPanel title={t('web.explore.aboutTown')}>
        <Fact label={t('web.explore.factState')} value={stateLabel(t, town.state)} />
        <Fact label={t('web.explore.factPlaces')} value={String(items.length)} />
        <Fact label={t('web.explore.factNames')} value={secondName(language, town.hi, town.en)} />
        {route && yatraOn ? (
          <View style={styles.routeBox}>
            <AppText variant="small" color="textSecondary">
              {t('presence.destination')}
            </AppText>
            <AppText display variant="subtitle" color="heading">
              {routeName(route, language)}
            </AppText>
            <AppText variant="small" color="textSecondary">
              {t('presence.routeLine', { km: route.km })}
            </AppText>
            <WebButton kind="quiet" icon={RouteIcon} label={t('presence.exploreRoute')} onPress={() => router.navigate('/yatra' as never)} />
          </View>
        ) : null}
      </InfoPanel>
      {town.centre ? (
        <MapBlock
          title={t('web.explore.townMapTitle')}
          hint={t('web.explore.townMapNote')}
          points={[{ id: town.id, lon: town.centre.longitude, lat: town.centre.latitude, active: true }]}
          height={isMobile ? 240 : 280}
          label={t('web.explore.townMapLabel', { town: name })}
          unavailable={t('web.explore.mapUnavailable')}
        />
      ) : (
        <InfoPanel title={t('web.explore.townMapTitle')}>
          <AppText variant="small" color="textSecondary">
            {t('web.explore.noMapPosition')}
          </AppText>
        </InfoPanel>
      )}
      {neighbours.length > 0 ? (
        <InfoPanel title={t('web.explore.neighbours')} padding={12}>
          {neighbours.map(({ town: other, km }) => (
            <LinkRow
              key={other.id}
              href={townHref(other.id)}
              title={townName(other, language)}
              subtitle={t('presence.aboutKm', { value: Math.max(1, Math.round(km)) })}
              art={<TownPicture town={other} />}
            />
          ))}
        </InfoPanel>
      ) : null}
    </View>
  );

  return (
    <WebPage>
      <WebHero
        minHeight={isMobile ? 380 : 440}
        image={photo}
        kicker={stateLabel(t, town.state)}
        title={name}
        body={secondName(language, town.hi, town.en)}
        art={
          photo ? undefined : (
            <Arch width={170} height={210}>
              <TownPicture town={town} />
            </Arch>
          )
        }
        extra={<HeroChips labels={chips} />}
        actions={<WebButton kind="glass" label={t('presence.seeAllTowns')} onPress={() => router.push('/brij-towns' as never)} />}
      />
      <Crumbs label={t('web.explore.crumbs')} items={[{ label: t('nav.explore'), href: '/explore' }, { label: t('presence.townsTitle'), href: '/brij-towns' }, { label: name }]} />
      <Split main={main} side={side} />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ one place */

/** A place of the built-in list. "I visited" saves a self-recorded visit in the Passport (a memory, never proof). */
export function TempleWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { language, colors } = useTheme();
  const { isMobile } = useBreakpoint();
  const params = useLocalSearchParams<{ town?: string; name?: string }>();
  const found = findTemple(params.town ?? '', params.name ?? '');
  const key = found ? templeKey(found.town.id, found.temple.en) : '';
  const { visits, reload } = useVisitsOf(key);
  const favourites = useFavourites();
  const [busy, setBusy] = useState(false);

  if (!found) {
    return (
      <WebPage maxWidth={760}>
        <WebEmpty icon={MapPin} title={t('ui.passportNotFound')} actionLabel={t('presence.seeAllTowns')} onAction={() => router.replace('/brij-towns' as never)} />
      </WebPage>
    );
  }
  const { town, temple } = found;
  const name = templeName(temple, language);
  const townLabel = townName(town, language);
  const others = town.temples.filter((x) => x.en !== temple.en);

  const markVisited = async () => {
    setBusy(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const today = localDateOf(nowMs(), deviceTimeZone());
      const result = await addVisit(db, owner.id, { id: randomUUID(), placeName: temple.en, visitedOn: today, note: '', placeId: key }, new Date().toISOString(), today);
      toast.show(t(result.ok ? 'ui.visitSaved' : 'ui.visitSaveFailed'), result.ok ? 'success' : 'error');
      await reload();
    } catch (error) {
      log.warn('could not save the visit', error);
      toast.show(t('ui.visitSaveFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const main = (
    <View style={styles.listCol}>
      <Panel padding={isMobile ? 20 : 28} style={styles.visitPanel}>
        <SectionHead kicker={t('ui.passportVisitsHere')} title={t('web.explore.visitHeading')} />
        <View style={styles.visitActions}>
          <WebButton icon={CalendarDays} label={t('ui.placeIVisited')} disabled={busy} onPress={() => void markVisited()} />
          <SaveButton saved={favourites.has(key)} onToggle={() => favourites.toggle(key)} name={name} />
        </View>
        <AppText variant="small" color="textSecondary">
          {t('ui.passportDisclaimer')} {t('web.explore.visitNote')}
        </AppText>
        <View style={[styles.rule, { backgroundColor: colors.separator }]} />
        {visits.length === 0 ? (
          <AppText variant="body" color="textSecondary">
            {t('ui.visitsEmpty')}
          </AppText>
        ) : (
          <View style={styles.visitList} accessibilityLiveRegion="polite">
            {visits.map((v) => (
              <View key={v.id} style={[styles.visitRow, { backgroundColor: colors.primarySoft }]}>
                <CalendarDays size={18} color={colors.primary} />
                <AppText variant="body" weight="semibold" color="heading">
                  {v.visitedOn}
                </AppText>
                <AppText variant="small" color="textSecondary">
                  {t('ui.visitSelfRecorded')}
                </AppText>
              </View>
            ))}
          </View>
        )}
      </Panel>
    </View>
  );
  const side = (
    <View style={styles.sideStack}>
      <InfoPanel title={t('web.explore.visitInfo')}>
        <Fact label={t('web.explore.factTown')} value={townLabel} />
        <Fact label={t('web.explore.factState')} value={stateLabel(t, town.state)} />
        <Fact label={t('web.explore.factNames')} value={secondName(language, temple.hi, temple.en)} />
      </InfoPanel>
      {town.centre ? (
        <MapBlock
          title={t('web.explore.townMapTitle')}
          hint={t('web.explore.templeMapNote')}
          points={[{ id: town.id, lon: town.centre.longitude, lat: town.centre.latitude, active: true }]}
          height={isMobile ? 240 : 260}
          label={t('web.explore.townMapLabel', { town: townLabel })}
          unavailable={t('web.explore.mapUnavailable')}
        />
      ) : null}
      {others.length > 0 ? (
        <InfoPanel title={t('presence.morePlaces', { town: townLabel })} padding={12}>
          {others.slice(0, 6).map((other) => (
            <LinkRow key={other.en} href={templeHref(town.id, other.en)} title={templeName(other, language)} art={<TownArt art={placeArt(other.en)} style={StyleSheet.absoluteFill} />} />
          ))}
          <LinkRow href={townHref(town.id)} title={t('presence.morePlaces', { town: townLabel })} />
        </InfoPanel>
      ) : null}
    </View>
  );

  return (
    <WebPage>
      <WebHero
        minHeight={isMobile ? 360 : 420}
        kicker={`${townLabel} · ${stateLabel(t, town.state)}`}
        title={name}
        body={secondName(language, temple.hi, temple.en)}
        art={
          <Arch width={170} height={210}>
            <TownArt art={placeArt(temple.en)} style={StyleSheet.absoluteFill} />
          </Arch>
        }
        actions={<WebButton kind="glass" label={t('presence.morePlaces', { town: townLabel })} onPress={() => router.push({ pathname: '/town', params: { id: town.id } } as never)} />}
      />
      <Crumbs label={t('web.explore.crumbs')} items={[{ label: t('nav.explore'), href: '/explore' }, { label: t('presence.townsTitle'), href: '/brij-towns' }, { label: townLabel, href: townHref(town.id) }, { label: name }]} />
      <Split main={main} side={side} />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ near you */

type Lookup = 'idle' | 'working' | 'denied' | 'failed' | 'outside' | 'found';

/**
 * Near you. The phone suggests places from always-on location; a browser cannot do that, so here the person picks a town or lets
 * the browser read the position once (tap to start; nothing is stored). The places, the towns close by and a map follow.
 */
export function NearbyWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, colors } = useTheme();
  const { isMobile, height } = useBreakpoint();
  const { summary } = usePresenceSummary();
  const favourites = useFavourites();
  const [picked, setPicked] = useState<string | null>(null);
  const [lookup, setLookup] = useState<Lookup>('idle');

  const town = townById(picked ?? (summary?.enabled ? summary.region : null));
  const items = useTownPlaces(town);
  const open = useOpenPlace(town);
  const around = useMemo(() => (town ? nearbyPlaces(town.id, 4, 1).map((p) => p.town) : []), [town]);
  const pickable = useMemo(() => BRIJ_TOWNS.filter((x) => x.centre).map((x) => ({ value: x.id, label: townName(x, language) })), [language]);

  const find = async () => {
    setLookup('working');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLookup('denied');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const region = regionAt(position.coords.latitude, position.coords.longitude);
      if (region && townById(region)) {
        setPicked(region);
        setLookup('found');
      } else {
        setLookup('outside');
      }
    } catch (error) {
      log.warn('could not read the position', error);
      setLookup('failed');
    }
  };

  const status =
    lookup === 'working'
      ? t('web.explore.finding')
      : lookup === 'denied'
        ? t('web.explore.locDenied')
        : lookup === 'failed'
          ? t('web.explore.locFailed')
          : lookup === 'outside'
            ? t('web.explore.locOutside')
            : lookup === 'found' && town
              ? t('web.explore.locFound', { town: townName(town, language) })
              : null;

  const finder = (
    <Panel padding={isMobile ? 20 : 28} style={styles.finder}>
      <View style={styles.finderTop}>
        <WebButton icon={LocateFixed} label={t('web.explore.findTown')} disabled={lookup === 'working'} onPress={() => void find()} />
        <WebButton kind="quiet" label={t('presence.seeAllTowns')} onPress={() => router.push('/brij-towns' as never)} />
      </View>
      {status ? (
        <AppText variant="body" color={lookup === 'found' ? 'heading' : 'textSecondary'} accessibilityLiveRegion="polite">
          {status}
        </AppText>
      ) : null}
      <AppText variant="small" color="textSecondary">
        {t('web.explore.locNote')}
      </AppText>
      <View style={[styles.rule, { backgroundColor: colors.separator }]} />
      <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
        {t('web.explore.pickTown').toUpperCase()}
      </AppText>
      <Pills label={t('web.explore.pickTown')} value={town?.id ?? ''} onChange={(v) => { setPicked(v); setLookup('idle'); }} options={pickable} />
    </Panel>
  );

  const name = town ? townName(town, language) : '';
  const main = (
    <View style={styles.listCol}>
      {finder}
      {town ? (
        <>
          <SectionHead kicker={t('web.explore.selectedKicker')} title={t('presence.placesIn', { town: name })} subtitle={t('presence.nearIntro', { town: name })} />
          {items.length > 0 ? (
            <Panel padding={12}>
              {items.map((item) => (
                <LinkRow
                  key={item.key}
                  title={templeName(item.temple, language)}
                  onPress={() => open(item)}
                  art={<TownArt art={placeArt(item.temple.en)} style={StyleSheet.absoluteFill} />}
                  trailing={
                    item.libraryId ? undefined : (
                      <SaveButton saved={favourites.has(templeKey(town.id, item.temple.en))} onToggle={() => favourites.toggle(templeKey(town.id, item.temple.en))} name={templeName(item.temple, language)} />
                    )
                  }
                />
              ))}
            </Panel>
          ) : (
            <WebEmpty icon={MapPin} title={t('presence.noPlaces', { town: name })} actionLabel={t('presence.seeAllTowns')} onAction={() => router.push('/brij-towns' as never)} />
          )}
          <AppText variant="small" color="textSecondary">
            {t('presence.namesNote')}
          </AppText>
        </>
      ) : (
        <WebEmpty icon={MapPin} title={t('web.explore.nearbyEmptyTitle')} body={t('web.explore.nearbyBrowserNote')} />
      )}
    </View>
  );
  const side = (
    <View style={styles.sideStack}>
      <MapBlock
        title={town ? t('web.explore.nearbyMap', { town: name }) : t('web.explore.mapTitle')}
        hint={t('web.explore.nearbyMapHint')}
        points={town ? townPoints([town, ...around], town.id) : townPoints(BRIJ_TOWNS)}
        height={mapHeightFor(height, isMobile)}
        onSelect={(id) => router.push({ pathname: '/town', params: { id } } as never)}
        label={t('web.explore.mapLabel')}
        unavailable={t('web.explore.mapUnavailable')}
      />
    </View>
  );

  return (
    <WebPage>
      <WebHero
        minHeight={isMobile ? 300 : 340}
        kicker={t('nav.explore')}
        title={t('presence.nearbyTitle')}
        body={t('web.explore.nearbyBody')}
        art={
          <Arch width={150} height={190}>
            {town ? <TownPicture town={town} /> : <TownArt art={{ kind: 'gate', palette: 'dawn' }} style={StyleSheet.absoluteFill} />}
          </Arch>
        }
      />
      <Crumbs label={t('web.explore.crumbs')} items={[{ label: t('nav.explore'), href: '/explore' }, { label: t('presence.nearbyTitle') }]} />
      <Split main={main} side={side} />
    </WebPage>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  main: { flex: 1, minWidth: 0 },
  side: { width: SIDE, flexShrink: 0 },
  stack: { gap: 28 },
  listCol: { gap: 24, minWidth: 0 },
  toolbar: { gap: 16 },
  sideStack: { gap: 20 },
  centre: { alignItems: 'center' },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  heroChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  routeBox: { gap: 6, paddingTop: 6 },
  visitPanel: { gap: 18 },
  visitActions: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' },
  visitList: { gap: 10 },
  visitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52, borderRadius: 14, flexWrap: 'wrap' },
  rule: { height: StyleSheet.hairlineWidth },
  finder: { gap: 14 },
  finderTop: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' },
});
