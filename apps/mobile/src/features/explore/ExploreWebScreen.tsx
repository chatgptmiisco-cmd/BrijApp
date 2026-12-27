import { useRouter } from 'expo-router';
import { ArrowRight, LocateFixed, SearchX } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/discovery';
import { BRIJ_STATES, BRIJ_TOWNS, templeName, townById, townName, type BrijState } from '@/core/presence/braj-towns';
import { nearbyPlaces, placeArt, templeKey } from '@/core/presence/place-art';
import { routeName, routeOfTown } from '@/core/presence/routes';
import { TownArt } from '@/components/TownArt';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { usePresenceSummary } from '@/features/presence/PresenceScreens';
import { Fact, LinkRow, PlaceCard, Pills, SaveButton, InfoPanel, TownCard, townHref } from '@/features/presence/PresenceWebParts';
import { matchingTowns } from '@/features/presence/ExploreTowns';
import { useOpenPlace, useTownPlaces } from '@/features/presence/TownScreens';
import { stateLabel } from '@/features/presence/town-ui';
import { useFavourites } from '@/features/presence/use-favourites';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebHero } from '@/web/ui/WebHero';
import { WebMapPanel, type MapPoint } from '@/web/ui/WebMapPanel';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { CATEGORIES } from './ExploreScreen';

const SIDE = 380;
const TOWN_CARDS = 6;

/** Which module each entry point belongs to; an entry is hidden when the server switched that module off (the phone shows all six). */
const CATEGORY_MODULE: Readonly<Record<string, 'passport' | 'shravan' | 'yatra' | 'parivar' | 'seva'>> = {
  places: 'passport',
  stories: 'shravan',
  routes: 'yatra',
  groups: 'parivar',
  events: 'parivar',
  seva: 'seva',
};

function CategoryTile({ icon: Icon, label, onPress }: { icon: (typeof CATEGORIES)[number]['icon']; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.cat,
        { backgroundColor: hovered ? colors.primarySoft : colors.card, borderColor: colors.separator },
        { transitionProperty: 'background-color, transform', transitionDuration: '180ms', transform: [{ translateY: hovered ? -3 : 0 }] } as never,
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      <View style={[styles.catDisc, { backgroundColor: colors.primarySoft }]}>
        <Icon size={24} color={colors.primary} strokeWidth={2} />
      </View>
      <AppText display variant="subtitle" color="heading" align="center">
        {label}
      </AppText>
    </WebPressable>
  );
}

/**
 * The town the person is in (only while always-on location is on, which the phone app offers), with its parikrama route and its
 * places; otherwise a plain invitation to find the town from the browser or to pick one.
 */
function YourTown({ summary }: { summary: ReturnType<typeof usePresenceSummary>['summary'] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, colors } = useTheme();
  const yatraOn = useModuleEnabled('yatra');
  const town = summary?.enabled ? townById(summary.region) : undefined;
  const route = routeOfTown(town?.id);
  return (
    <InfoPanel title={town ? t('presence.bannerPill') : t('presence.liveTitle')}>
      {town ? (
        <>
          <AppText display variant="headline" color="heading">
            {townName(town, language)}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('presence.hereNow')}
          </AppText>
          {route && yatraOn ? (
            <View style={[styles.route, { backgroundColor: colors.primarySoft }]}>
              <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(1.4) }}>
                {t('presence.destination').toUpperCase()}
              </AppText>
              <AppText display variant="subtitle" color="heading">
                {routeName(route, language)}
              </AppText>
              <AppText variant="small" color="textSecondary">
                {t('presence.routeLine', { km: route.km })}
              </AppText>
            </View>
          ) : null}
          <View style={styles.actions}>
            {route && yatraOn ? <WebButton label={t('presence.exploreRoute')} onPress={() => router.navigate('/yatra' as never)} /> : null}
            <WebButton kind="quiet" label={t('presence.placesCount', { count: town.temples.length })} onPress={() => router.push(townHref(town.id) as never)} />
          </View>
        </>
      ) : (
        <>
          <AppText variant="body" color="textSecondary">
            {t('web.explore.hereInvite')}
          </AppText>
          <WebButton icon={LocateFixed} label={t('web.explore.findTown')} onPress={() => router.push('/nearby' as never)} />
        </>
      )}
    </InfoPanel>
  );
}

/** The places of the town the person is in, then the places of the towns close to it (the phone's two rails, as cards and rows). */
function LocationSections({ summary }: { summary: ReturnType<typeof usePresenceSummary>['summary'] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const { isMobile } = useBreakpoint();
  const favourites = useFavourites();
  const town = summary?.enabled ? townById(summary.region) : undefined;
  const items = useTownPlaces(town);
  const open = useOpenPlace(town);
  if (!town) return null;
  const name = townName(town, language);
  const near = nearbyPlaces(town.id);
  return (
    <>
      {items.length > 0 ? (
        <View style={styles.block}>
          <SectionHead
            kicker={t('presence.bannerPill')}
            title={t('presence.placesIn', { town: name })}
            action={t('ui.exploreViewAll')}
            onAction={() => router.push(townHref(town.id) as never)}
          />
          <Grid columns={isMobile ? 1 : 2} gap={isMobile ? 16 : 24}>
            {items.slice(0, 4).map((item) => (
              <PlaceCard key={item.key} temple={item.temple} height={isMobile ? 190 : 200} onPress={() => open(item)} />
            ))}
          </Grid>
        </View>
      ) : null}
      {near.length > 0 ? (
        <View style={styles.block}>
          <SectionHead title={t('presence.sacredNear')} subtitle={t('presence.sacredNearHint', { town: name })} />
          <Panel padding={12}>
            {near.map((place) => (
              <LinkRow
                key={place.id}
                href={`/temple?town=${encodeURIComponent(place.town.id)}&name=${encodeURIComponent(place.temple.en)}`}
                title={templeName(place.temple, language)}
                subtitle={`${townName(place.town, language)} · ${t('presence.aboutKm', { value: Math.max(1, Math.round(place.km)) })}`}
                art={<TownArt art={placeArt(place.temple.en)} style={StyleSheet.absoluteFill} />}
                trailing={<SaveButton saved={favourites.has(templeKey(place.town.id, place.temple.en))} onToggle={() => favourites.toggle(templeKey(place.town.id, place.temple.en))} name={templeName(place.temple, language)} />}
              />
            ))}
          </Panel>
        </View>
      ) : null}
    </>
  );
}

/**
 * Explore as a discovery page: the painting hero, a search with state filters, the entry points to the other modules, a grid of
 * towns with a map beside it, and the location-based sections when the person's town is known. Search and filters narrow the
 * towns exactly as on the phone (searching hides the location sections).
 */
export function ExploreWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isMobile, isTablet, isWide, height } = useBreakpoint();
  const { summary } = usePresenceSummary();
  const enabled = {
    passport: useModuleEnabled('passport'),
    shravan: useModuleEnabled('shravan'),
    yatra: useModuleEnabled('yatra'),
    parivar: useModuleEnabled('parivar'),
    seva: useModuleEnabled('seva'),
  };
  const [query, setQuery] = useState('');
  const [state, setState] = useState<BrijState | ''>('');
  const [all, setAll] = useState(false);

  const towns = useMemo(() => matchingTowns(query, state), [query, state]);
  const searching = query.trim() !== '' || state !== '';
  const shown = all || searching ? towns : towns.slice(0, TOWN_CARDS);
  const points = useMemo<MapPoint[]>(
    () => towns.flatMap((town) => (town.centre ? [{ id: town.id, lon: town.centre.longitude, lat: town.centre.latitude }] : [])),
    [towns],
  );
  const categories = CATEGORIES.filter((c) => enabled[CATEGORY_MODULE[c.key] ?? 'passport']);
  const gap = isMobile ? 16 : 24;
  const openTown = (id: string) => router.push({ pathname: '/town', params: { id } } as never);

  const side: ReactNode = (
    <View style={styles.sideStack}>
      <InfoPanel title={t('web.explore.mapTitle')} padding={16}>
        <WebMapPanel
          points={points}
          height={isMobile ? 280 : Math.max(360, Math.min(520, height - 300))}
          onSelect={openTown}
          label={t('web.explore.mapLabel')}
          unavailable={t('web.explore.mapUnavailable')}
        />
        <AppText variant="small" color="textSecondary">
          {t('web.explore.mapHint')}
        </AppText>
      </InfoPanel>
      {searching ? null : <YourTown summary={summary} />}
      {!searching ? (
        <InfoPanel title={t('web.explore.atAGlance')}>
          <Fact label={t('presence.townsTitle')} value={String(BRIJ_TOWNS.length)} />
          {BRIJ_STATES.map((s) => (
            <Fact key={s} label={stateLabel(t, s)} value={String(BRIJ_TOWNS.filter((x) => x.state === s).length)} />
          ))}
        </InfoPanel>
      ) : null}
    </View>
  );

  const main: ReactNode = (
    <View style={styles.mainCol}>
      <View style={styles.block}>
        <SectionHead
          kicker={t('nav.explore')}
          title={t('presence.townsTitle')}
          subtitle={t('presence.townsIntro')}
          action={t('ui.exploreViewAll')}
          onAction={() => router.push('/brij-towns' as never)}
        />
        {towns.length === 0 ? (
          <WebEmpty
            icon={SearchX}
            title={t('ui.exploreNothing')}
            body={t('ui.exploreNothingBody')}
            actionLabel={t('web.explore.clearFilters')}
            onAction={() => {
              setQuery('');
              setState('');
            }}
          />
        ) : (
          <TourTarget id="explore.towns">
            <Grid columns={isMobile ? 1 : 2} gap={gap}>
              {shown.map((town) => (
                <TownCard key={town.id} town={town} height={isMobile ? 210 : 240} here={summary?.enabled === true && summary.region === town.id} onPress={() => openTown(town.id)} />
              ))}
            </Grid>
          </TourTarget>
        )}
        {!all && !searching && towns.length > TOWN_CARDS ? (
          <View style={styles.centre}>
            <WebButton kind="quiet" icon={ArrowRight} label={t('web.explore.showMore')} onPress={() => setAll(true)} />
          </View>
        ) : null}
      </View>
      {searching ? null : <LocationSections summary={summary} />}
    </View>
  );

  return (
    <WebPage>
      <WebHero
        minHeight={isMobile ? 340 : 400}
        image={artwork('exploreHeader')}
        imagePosition="right top"
        kicker={t('nav.explore')}
        title={t('ui.exploreHeroTitle')}
        body={t('ui.exploreSubtitle')}
        actions={
          <>
            <WebButton kind="gold" label={t('presence.townsTitle')} onPress={() => router.push('/brij-towns' as never)} />
            <WebButton kind="glass" icon={LocateFixed} label={t('presence.nearbyTitle')} onPress={() => router.push('/nearby' as never)} />
            <GuideHelpButton tourId="explore" onHero />
          </>
        }
      />
      <GuideOffer tourId="explore" />

      <Reveal>
        <TourTarget id="explore.search">
          <Panel padding={isMobile ? 16 : 24} style={styles.toolbar}>
            <SearchField pill value={query} onChangeText={setQuery} placeholder={t('web.explore.searchTowns')} clearLabel={t('ui.clearSearch')} />
            <Pills
              label={t('presence.filterTowns')}
              value={state}
              onChange={(v) => setState(v as BrijState | '')}
              options={[{ value: '' as BrijState | '', label: t('presence.filterAll') }, ...BRIJ_STATES.map((s) => ({ value: s as BrijState | '', label: stateLabel(t, s) }))]}
            />
            <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
              {t('web.explore.townsShown', { count: towns.length, total: BRIJ_TOWNS.length })}
            </AppText>
          </Panel>
        </TourTarget>
      </Reveal>

      {categories.length > 0 ? (
        <View style={styles.block}>
          <SectionHead title={t('web.explore.startHere')} />
          <TourTarget id="explore.categories">
            <Grid columns={isMobile ? 2 : isTablet ? 3 : categories.length >= 6 ? 6 : categories.length} gap={gap}>
              {categories.map((c) => (
                <CategoryTile key={c.key} icon={c.icon} label={t(c.labelKey)} onPress={() => router.push(c.href as never)} />
              ))}
            </Grid>
          </TourTarget>
        </View>
      ) : null}

      {isWide ? (
        <View style={styles.split}>
          <View style={styles.mainWrap}>{main}</View>
          <View style={[styles.sideWrap, STICKY]}>{side}</View>
        </View>
      ) : (
        <View style={styles.stack}>
          {side}
          {main}
        </View>
      )}
    </WebPage>
  );
}

const STICKY = { position: 'sticky', top: 24 } as never;

const styles = StyleSheet.create({
  toolbar: { gap: 16 },
  block: { gap: 24 },
  cat: { alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 130, paddingVertical: 20, paddingHorizontal: 12, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, cursor: 'pointer' as never },
  catDisc: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 32 },
  mainWrap: { flex: 1, minWidth: 0 },
  mainCol: { gap: 48, minWidth: 0 },
  sideWrap: { width: SIDE, flexShrink: 0 },
  sideStack: { gap: 20 },
  stack: { gap: 40 },
  centre: { alignItems: 'center' },
  route: { gap: 4, padding: 16, borderRadius: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
