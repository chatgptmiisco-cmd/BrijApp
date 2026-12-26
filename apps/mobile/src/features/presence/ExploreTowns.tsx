import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowRight, ChevronRight, Heart } from 'lucide-react-native';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { TourTarget } from '@/features/guide/TourTarget';
import { SectionRow } from '@/components/ExploreSectionRow';
import { PressableScale } from '@/components/PressableScale';
import { TownArt } from '@/components/TownArt';
import { BRIJ_TOWNS, templeName, townById, townName, type BrijState } from '@/core/presence/braj-towns';
import { nearbyPlaces, placeArt, townArt } from '@/core/presence/place-art';
import { routeName, routeOfTown } from '@/core/presence/routes';
import { useTheme } from '@/theme/ThemeProvider';
import type { PresenceSummary } from '@/core/presence/presence-store';
import { usePresenceSummary } from './PresenceScreens';
import { SolidPin } from '@/components/SolidPin';
import { secondName } from './town-ui';
import { useFavourites } from './use-favourites';
import { useOpenPlace, useTownPlaces } from './TownScreens';

/** The Brij towns whose name matches a search (all of them when the search is empty). */
export function matchingTowns(query: string, state: BrijState | '' = '') {
  const q = query.trim().toLowerCase();
  const inState = state === '' ? BRIJ_TOWNS : BRIJ_TOWNS.filter((town) => town.state === state);
  return q === '' ? inState : inState.filter((town) => `${town.en} ${town.hi} ${town.gu}`.toLowerCase().includes(q));
}

/** Round pictures of the towns of Brij, in a row you can swipe. */
function TownBubbles({ query, state }: { query: string; state: BrijState | '' }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const towns = matchingTowns(query, state);
  if (towns.length === 0) return null;
  const shown = towns.slice(0, 8);
  return (
    <TourTarget id="explore.towns">
    <View style={styles.block}>
      <SectionRow icon="pin" title={t('presence.townsTitle')} viewAll={t('ui.exploreViewAll')} onViewAll={() => router.push('/brij-towns' as never)} />
      <FlatList
        horizontal
        data={shown}
        keyExtractor={(town) => town.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.bubbles}
        initialNumToRender={6}
        maxToRenderPerBatch={4}
        windowSize={3}
        renderItem={({ item: town }) => {
          const name = townName(town, language);
          return (
            <PressableScale
              onPress={() => router.push({ pathname: '/town', params: { id: town.id } } as never)}
              accessibilityRole="button"
              accessibilityLabel={name}
              style={styles.bubble}
            >
              <View style={[styles.bubbleRing, { borderColor: colors.accent }]}>
                <TownArt art={townArt(town)} style={StyleSheet.absoluteFill} />
              </View>
              <AppText variant="caption" roboto weight="medium" numberOfLines={2} align="center" maxScale={1.2}>
                {name}
              </AppText>
            </PressableScale>
          );
        }}
      />
    </View>
    </TourTarget>
  );
}

/** Tells the person how to switch on the location these sections need (or that they are outside the towns). */
function LocationHint({ summary }: { summary: PresenceSummary | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  if (!summary) return null;
  const off = !summary.enabled;
  const text = off
    ? t('presence.turnOnHint', { where: `${t('profile.title')} → ${t('presence.rowTitle')}` })
    : t('presence.notInTownHint');
  return (
    <PressableScale
      onPress={() => router.push('/settings/location-tracking' as never)}
      accessibilityRole="button"
      accessibilityLabel={text}
      style={[styles.hint, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <SolidPin size={20} hole={colors.card} />
      <AppText variant="small" roboto color="textSecondary" style={styles.hintText}>
        {text}
      </AppText>
      <ChevronRight size={18} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

/**
 * One banner: the town the person is in, its destination (when the town has a well-known parikrama) and
 * buttons to the route (Yatra, where a walk is recorded) and to the town's places; or the Brij Towns
 * invitation when location is off or the person is not in a town the app can recognise.
 */
function TownBanner({ summary }: { summary: PresenceSummary | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, theme, language } = useTheme();
  const town = summary?.enabled ? townById(summary.region) : undefined;
  const route = routeOfTown(town?.id);
  const deep = theme.gradients.brand[0];
  const art = town ? townArt(town) : { kind: 'shikhara' as const, palette: 'dawn' as const };
  const name = town ? townName(town, language) : '';
  const gold = '#E6C885';
  const go = () => router.push((town ? { pathname: '/town', params: { id: town.id } } : '/brij-towns') as never);
  return (
    <View style={styles.banner}>
      <LinearGradient colors={[deep, theme.gradients.brand[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.bannerArt}>
        <TownArt art={art} birds style={StyleSheet.absoluteFill} />
      </View>
      <LinearGradient
        colors={[deep, withAlpha(deep, 0.86), withAlpha(deep, 0)]}
        locations={[0.34, 0.52, 0.82]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.bannerBody}>
        {town ? (
          <>
            <View style={[styles.pill, { backgroundColor: colors.card }]}>
              <View style={styles.dot} />
              <AppText variant="caption" roboto weight="medium" color="heading" maxScale={1.15}>
                {t('presence.bannerPill')}
              </AppText>
            </View>
            <View style={styles.nameLine}>
              <AppText variant="title" display color="onHero" numberOfLines={1} style={styles.nameBig}>
                {name}
              </AppText>
              <AppText variant="bodyLarge" roboto color="onHero" numberOfLines={1}>
                {secondName(language, town.hi, town.en)}
              </AppText>
            </View>
            <View style={styles.timeline}>
              <View style={styles.rail2}>
                <View style={styles.railDot} />
                {route ? <View style={styles.railLine} /> : null}
                {route ? <SolidPin size={16} hole={deep} /> : null}
              </View>
              <View style={styles.timelineText}>
                <AppText variant="small" roboto color="onHero" maxScale={1.15}>
                  {t('presence.hereNow')}
                </AppText>
                {route ? (
                  <View style={styles.destination}>
                    <AppText variant="caption" roboto weight="medium" maxScale={1.15} style={[styles.destLabel, { color: gold }]}>
                      {t('presence.destination').toUpperCase()}
                    </AppText>
                    <AppText variant="bodyLarge" display color="onHero" numberOfLines={2}>
                      {routeName(route, language)}
                    </AppText>
                    <AppText variant="caption" roboto color="onHero" maxScale={1.15}>
                      {t('presence.routeLine', { km: route.km })}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={styles.buttons}>
              {route ? (
                <PressableScale
                  onPress={() => router.navigate('/yatra')}
                  accessibilityRole="button"
                  accessibilityLabel={t('presence.exploreRoute')}
                  style={[styles.button, { backgroundColor: colors.card }]}
                >
                  <AppText variant="small" roboto weight="medium" color="heading" maxScale={1.15}>
                    {t('presence.exploreRoute')}
                  </AppText>
                  <ArrowRight size={15} color={colors.primary} strokeWidth={2} />
                </PressableScale>
              ) : null}
              <PressableScale
                onPress={go}
                accessibilityRole="button"
                accessibilityLabel={t('presence.placesCount', { count: town.temples.length })}
                style={[styles.button, route ? styles.buttonGhost : { backgroundColor: colors.card }]}
              >
                <AppText variant="small" roboto weight="medium" color={route ? 'onHero' : 'heading'} maxScale={1.15}>
                  {t('presence.placesCount', { count: town.temples.length })}
                </AppText>
              </PressableScale>
            </View>
          </>
        ) : (
          <>
            <AppText variant="title" display color="onHero">
              {t('presence.liveTitle')}
            </AppText>
            <AppText variant="small" roboto color="onHero" maxScale={1.15}>
              {summary && summary.enabled
                ? t('presence.notInTownHint')
                : t('presence.turnOnHint', { where: `${t('profile.title')} → ${t('presence.rowTitle')}` })}
            </AppText>
            {summary && !summary.enabled ? (
              <PressableScale
                onPress={() => router.push('/settings/location-tracking' as never)}
                accessibilityRole="button"
                accessibilityLabel={t('presence.turnOn')}
                style={[styles.button, { backgroundColor: colors.card }]}
              >
                <AppText variant="small" roboto weight="medium" color="heading" maxScale={1.15}>
                  {t('presence.turnOn')}
                </AppText>
                <ArrowRight size={15} color={colors.primary} strokeWidth={2} />
              </PressableScale>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

/** A short swipeable row of the places of the town the person is in. */
function PlacesRail({ summary }: { summary: PresenceSummary | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, language } = useTheme();
  const town = summary?.enabled ? townById(summary.region) : undefined;
  const items = useTownPlaces(town);
  const open = useOpenPlace(town);
  if (!town) {
    if (!summary) return null;
    return (
      <View style={styles.block}>
        <SectionRow icon="pin" title={t('presence.placesInYourTown')} viewAll={t('presence.townsTitle')} onViewAll={() => router.push('/brij-towns' as never)} />
        <LocationHint summary={summary} />
      </View>
    );
  }
  if (items.length === 0) return null;
  const name = townName(town, language);
  return (
    <View style={styles.block}>
      <SectionRow
        icon="pin"
        title={t('presence.placesIn', { town: name })}
        viewAll={t('ui.exploreViewAll')}
        onViewAll={() => router.push({ pathname: '/town', params: { id: town.id } } as never)}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {items.slice(0, 8).map((item) => (
          <PressableScale
            key={item.key}
            onPress={() => open(item)}
            accessibilityRole="button"
            accessibilityLabel={templeName(item.temple, language)}
            style={[styles.railCard, { backgroundColor: colors.card }]}
          >
            <View style={styles.railPic}>
              <TownArt art={placeArt(item.temple.en)} style={StyleSheet.absoluteFill} />
            </View>
            <AppText variant="caption" display weight="bold" numberOfLines={2} maxScale={1.2} style={styles.railName}>
              {templeName(item.temple, language)}
            </AppText>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

/** Compact row of "Sacred Places Near You": picture, name, town and distance, chevron. */
function NearRow({ name, art, line, saved, onSave, onPress }: { name: string; art: ReturnType<typeof placeArt>; line: string; saved: boolean; onSave: () => void; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${name}, ${line}`} style={[styles.nearRow, { backgroundColor: colors.card }]}>
      <View style={styles.nearPic}>
        <TownArt art={art} style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.nearBody}>
        <AppText variant="body" roboto weight="bold" numberOfLines={2} maxScale={1.2}>
          {name}
        </AppText>
        <View style={styles.nearLine}>
          <SolidPin size={14} hole={colors.card} />
          <AppText variant="caption" roboto color="textSecondary" numberOfLines={1} maxScale={1.2} style={styles.nearText}>
            {line}
          </AppText>
        </View>
      </View>
      <View style={styles.nearSide}>
        <PressableScale
          onPress={onSave}
          accessibilityRole="button"
          accessibilityLabel={`${t(saved ? 'presence.saveOff' : 'presence.saveOn')}: ${name}`}
          accessibilityState={{ selected: saved }}
          hitSlop={8}
          style={[styles.heart, { backgroundColor: colors.primarySoft }]}
        >
          <Heart size={16} color={colors.primary} fill={saved ? colors.primary : 'transparent'} strokeWidth={2} />
        </PressableScale>
        <ChevronRight size={18} color={colors.text} strokeWidth={2} />
      </View>
    </PressableScale>
  );
}

/** Places of the towns close to the one the person is in (never the town itself). */
function SacredNearYou({ summary }: { summary: PresenceSummary | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const favourites = useFavourites();
  const here = summary?.enabled ? townById(summary.region) : undefined;
  if (!here) {
    if (!summary) return null;
    return (
      <View style={styles.block}>
        <SectionRow icon="pin" title={t('presence.sacredNear')} viewAll={t('presence.townsTitle')} onViewAll={() => router.push('/brij-towns' as never)} />
        <LocationHint summary={summary} />
      </View>
    );
  }
  const places = nearbyPlaces(here.id);
  if (places.length === 0) return null;
  return (
    <View style={styles.block}>
      <SectionRow icon="pin" title={t('presence.sacredNear')} viewAll={t('ui.exploreViewAll')} onViewAll={() => router.push('/brij-towns' as never)} />
      <AppText variant="small" roboto color="textSecondary">
        {t('presence.sacredNearHint', { town: townName(here, language) })}
      </AppText>
      <View style={styles.list}>
        {places.map((place) => (
          <NearRow
            key={place.id}
            name={templeName(place.temple, language)}
            art={placeArt(place.temple.en)}
            line={`${townName(place.town, language)} · ${t('presence.aboutKm', { value: Math.max(1, Math.round(place.km)) })}`}
            saved={favourites.has(place.id)}
            onSave={() => favourites.toggle(place.id)}
            onPress={() => router.push({ pathname: '/temple', params: { town: place.town.id, name: place.temple.en } } as never)}
          />
        ))}
      </View>
    </View>
  );
}

/** The Brij towns sections of Explore. While searching only the matching towns are shown. */
export function ExploreTownSections({ query, state = '' }: { query: string; state?: BrijState | '' }) {
  const { summary } = usePresenceSummary();
  const searching = query.trim() !== '';
  return (
    <View style={styles.sections}>
      <TownBubbles query={query} state={state} />
      {searching ? null : (
        <>
          <TownBanner summary={summary} />
          <PlacesRail summary={summary} />
          <SacredNearYou summary={summary} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: 16 },
  block: { gap: spacing.sm + 2 },
  bubbles: { gap: spacing.md, paddingRight: spacing.lg },
  bubble: { width: 66, alignItems: 'center', gap: 6 },
  bubbleRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2, overflow: 'hidden' },
  banner: { minHeight: 230, borderRadius: 24, overflow: 'hidden', justifyContent: 'center' },
  bannerArt: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '62%' },
  bannerBody: { paddingVertical: 18, paddingHorizontal: 18, gap: 8, alignItems: 'flex-start', maxWidth: '86%' },
  nameLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  nameBig: { flexShrink: 1 },
  timeline: { flexDirection: 'row', gap: 10 },
  rail2: { alignItems: 'center', paddingTop: 5, width: 16 },
  railDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF' },
  railLine: { flex: 1, minHeight: 34, borderLeftWidth: 1.5, borderStyle: 'dotted', borderColor: 'rgba(255,255,255,0.7)', marginVertical: 3 },
  timelineText: { gap: 10, flexShrink: 1 },
  destination: { gap: 2 },
  destLabel: { letterSpacing: 0.8 },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: 4, flexWrap: 'wrap' },
  buttonGhost: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'rgba(255,255,255,0.12)' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2C6253' },
  button: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 40, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  rail: { gap: spacing.md, paddingRight: spacing.lg },
  railCard: { width: 128, borderRadius: 16, overflow: 'hidden', paddingBottom: 10 },
  railPic: { height: 84 },
  railName: { paddingHorizontal: 10, paddingTop: 8 },
  list: { gap: spacing.sm + 2 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, padding: 14, borderRadius: 16, borderWidth: 1 },
  hintText: { flex: 1 },
  nearRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 8, paddingRight: 12, borderRadius: 16 },
  nearPic: { width: 76, height: 72, borderRadius: 12, overflow: 'hidden' },
  nearBody: { flex: 1, gap: 4 },
  nearLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nearText: { flexShrink: 1 },
  nearSide: { alignItems: 'flex-end', justifyContent: 'space-between', alignSelf: 'stretch', paddingVertical: 2 },
  heart: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
