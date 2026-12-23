import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BadgeCheck, Check, ChevronRight, Circle, CircleCheck, Footprints, MapPin, Plus, QrCode, Stamp, type LucideIcon } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { mix, radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { TitleBadge } from '@/components/TitleBadge';
import { Art } from '@/components/art/Art';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { FilterChips, PlaceCard } from '@/components/discovery';
import { IconButton } from '@/components/IconButton';
import { PressableScale } from '@/components/PressableScale';
import { ProgressBar, SkeletonLoader } from '@/components/Progress';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toast';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useYatraStore } from '@/stores/yatra-store';
import { useTheme } from '@/theme/ThemeProvider';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { artForKey } from '@/features/shravan/story-view';
import { artwork } from '@/theme/artwork';
import { placeArtworkKey, regionArtworkKey, stampArtworkKey } from '@/theme/artwork-keys';
import { computeProgress, type PassportProgress } from './passport-progress';
import { QrScannerPreview } from './QrScannerPreview';
import { VisitsSection } from './VisitsSection';
import { addVisit, listVisits, type Visit } from './visits-sql';

const log = createLogger('passport-screens');
const nowMs = () => Date.now();
const PLACE_ART = ['templeArch', 'hills', 'lotus', 'tulsi'] as const;

interface PlaceView {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly sample: boolean;
  readonly reviewed: boolean;
}

/** Places from the shared catalogue plus this person's own visits, and the counting rules applied. */
function usePassport() {
  const { language } = useTheme();
  const { items, loaded } = useContentList('place');
  const [visits, setVisits] = useState<Visit[]>([]);
  const [visitsLoaded, setVisitsLoaded] = useState(false);

  const reload = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setVisits(await listVisits(db, owner.id, 500));
    } catch (error) {
      log.warn('could not read visits', error);
    } finally {
      setVisitsLoaded(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const places = useMemo<PlaceView[]>(
    () =>
      items.map((p) => ({
        id: p.id,
        name: pickLocalized(p.data, 'name', language),
        region: String(p.data.region ?? ''),
        sample: p.sample,
        reviewed: p.data.reviewed === true,
      })),
    [items, language],
  );
  const progress: PassportProgress = useMemo(
    () => computeProgress(places, visits.map((v) => ({ placeId: v.placeId, visitedOn: v.visitedOn }))),
    [places, visits],
  );
  return { places, visits, progress, loading: !loaded || !visitsLoaded, reload };
}

function usePlaceVisitAction(reload: () => Promise<void>) {
  const { t } = useTranslation();
  const toast = useToast();
  return async (place: PlaceView) => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const today = localDateOf(nowMs(), deviceTimeZone());
      const result = await addVisit(
        db,
        owner.id,
        { id: randomUUID(), placeName: place.name, visitedOn: today, note: '', placeId: place.id },
        new Date().toISOString(),
        today,
      );
      if (!result.ok) {
        toast.show(t('ui.visitSaveFailed'), 'error');
        return;
      }
      await reload();
    } catch (error) {
      log.warn('could not save the visit', error);
      toast.show(t('ui.visitSaveFailed'), 'error');
    }
  };
}

function PassportStat({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={[styles.statDisc, { backgroundColor: colors.primarySoft }]}>
        <Icon size={19} color={colors.primary} />
      </View>
      <View style={styles.statText}>
        <AppText variant="bodyLarge" roboto weight="bold" numberOfLines={1} maxScale={1.25}>
          {value}
        </AppText>
        <AppText variant="caption" roboto color="textSecondary" numberOfLines={2} maxScale={1.25}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ home (cover, stats, regions) */

function PassportCover({ title, subtitle }: { title: string; subtitle: string }) {
  const { theme } = useTheme();
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');
  return (
    <View style={styles.cover}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {image ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={image} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
          <LinearGradient
            colors={[deep, withAlpha(deep, 0.82), withAlpha(deep, 0)]}
            locations={[0.18, 0.4, 0.7]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      <View pointerEvents="none" style={styles.coverFrame} />
      <View style={styles.coverText}>
        <AppText variant="title" display color="onHero" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="small" roboto color="onHero">
          {subtitle}
        </AppText>
      </View>
    </View>
  );
}

export function PassportHome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { places, progress, loading } = usePassport();
  const journeys = useYatraStore((s) => s.saved.length);
  const percent = progress.placesTotal === 0 ? 0 : Math.round((progress.placesVisited / progress.placesTotal) * 100);
  const skyline = artwork('deco.greeting');
  const lotus = artwork('icon.lotus');
  const allPlaces = () => router.push('/passport/collection' as never);

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <View style={styles.header}>
        <TitleBadge icon={Stamp} />
        <View style={styles.grow}>
          <AppText variant="title" display color="heading" accessibilityRole="header" numberOfLines={2}>
            {t('modules.passport.name')}
          </AppText>
          <AppText variant="small" roboto color="textSecondary">
            {t('ui.ppSub')}
          </AppText>
        </View>
        <TourTarget id="passport.scan">
          <IconButton icon={QrCode} accessibilityLabel={t('ui.qrScan')} onPress={() => router.push('/passport/scan' as never)} style={styles.headerButton} />
        </TourTarget>
        <GuideHelpButton tourId="passport" />
      </View>

      <GuideOffer tourId="passport" />

      <TourTarget id="passport.cover">
        <PassportCover title={t('ui.ppCoverTitle')} subtitle={t('ui.passportCoverSub')} />
      </TourTarget>

      <TourTarget id="passport.stats">
      <View style={[styles.statsStrip, { backgroundColor: colors.card }]}>
        <PassportStat icon={MapPin} value={`${progress.placesVisited} / ${progress.placesTotal}`} label={t('ui.passportPlacesVisited')} />
        <View style={[styles.statDivider, { backgroundColor: colors.separator }]} />
        <PassportStat icon={Footprints} value={String(journeys)} label={t('ui.passportJourneys')} />
        <View style={[styles.statDivider, { backgroundColor: colors.separator }]} />
        <PassportStat icon={BadgeCheck} value={`${percent}%`} label={t('ui.passportCompletion')} />
      </View>
      </TourTarget>

      {places.some((p) => p.sample) ? <StatusPill label={t('ui.passportSampleShort')} tone="warning" /> : null}

      {loading ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : progress.collections.length === 0 ? (
        <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText>
      ) : (
        <>
          <TourTarget id="passport.collection">
          <View style={styles.sectionHead}>
            <AppText variant="subtitle" roboto weight="medium" accessibilityRole="header" style={styles.grow}>
              {t('ui.ppProgress')}
            </AppText>
            <PressableScale onPress={allPlaces} accessibilityRole="button" accessibilityLabel={t('ui.ppViewAll')} style={styles.viewAll}>
              <AppText variant="small" roboto weight="medium" color="primary">
                {t('ui.ppViewAll')}
              </AppText>
              <ChevronRight size={16} color={colors.primary} />
            </PressableScale>
          </View>
          </TourTarget>
          <View style={styles.regionDots}>
            {progress.collections.slice(0, 5).map((c) => (
              <PressableScale
                key={c.region}
                onPress={() => router.push({ pathname: '/passport/collection', params: { region: c.region } } as never)}
                accessibilityRole="button"
                accessibilityLabel={`${c.region}. ${t('ui.ppProgressOf', { done: c.visited, total: c.total })}`}
                style={styles.regionDot}
              >
                <View style={[styles.dot, c.visited > 0 ? { backgroundColor: colors.primary } : { backgroundColor: colors.primarySoft, borderColor: colors.border, borderWidth: 1.5 }]}>
                  {c.visited > 0 ? <Check size={22} color={colors.onPrimary} strokeWidth={2.6} /> : null}
                </View>
                <AppText variant="caption" roboto color={c.visited > 0 ? 'text' : 'textSecondary'} numberOfLines={1} maxScale={1.2}>
                  {c.region}
                </AppText>
              </PressableScale>
            ))}
          </View>

          <AppText variant="subtitle" roboto weight="medium" accessibilityRole="header">
            {t('ui.ppByRegion')}
          </AppText>
          <View style={styles.regionCards}>
            {progress.collections.map((c) => {
              const first = places.find((p) => p.region === c.region);
              const stamp = first ? artwork(stampArtworkKey(first.id)) : null;
              const photo = artwork(regionArtworkKey(c.region));
              return (
                <PressableScale
                  key={c.region}
                  onPress={() => router.push({ pathname: '/passport/collection', params: { region: c.region } } as never)}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.region}. ${t('ui.ppProgressOf', { done: c.visited, total: c.total })}`}
                  style={[styles.regionCard, { backgroundColor: colors.accentSoft }]}
                >
                  <View style={[styles.regionPic, { backgroundColor: colors.primarySoft }]}>
                    {photo ? (
                      <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
                    ) : stamp ? (
                      <Image source={stamp} style={styles.regionStamp} contentFit="contain" accessible={false} />
                    ) : (
                      <Art name={artForKey(c.region, PLACE_ART)} width={60} />
                    )}
                  </View>
                  <View style={styles.regionBody}>
                    <AppText variant="bodyLarge" display color="heading" numberOfLines={1}>
                      {c.region}
                    </AppText>
                    <AppText variant="caption" roboto color="textSecondary" numberOfLines={1}>
                      {t('ui.ppProgressOf', { done: c.visited, total: c.total })}
                    </AppText>
                    <ProgressBar value={c.fraction} label={c.region} />
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </>
      )}

      <View style={[styles.tagline, { backgroundColor: colors.accentSoft }]}>
        {skyline ? <Image source={skyline} contentFit="contain" contentPosition="bottom right" style={styles.taglineArt} accessible={false} /> : null}
        {lotus ? <Image source={lotus} contentFit="contain" style={styles.taglineLotus} accessible={false} /> : null}
        <AppText variant="bodyLarge" display italic color="text" style={styles.taglineText}>
          {t('ui.ppTagline')}
        </AppText>
      </View>

      <TourTarget id="passport.add">
        <PrimaryButton label={t('ui.ppAdd')} icon={<Plus size={22} color={colors.onPrimary} />} onPress={() => router.push('/passport/history' as never)} />
      </TourTarget>
      <TourTarget id="passport.history">
        <SecondaryButton label={t('ui.passportHistory')} onPress={() => router.push('/passport/history' as never)} />
      </TourTarget>
      <AppText variant="caption" roboto color="textSecondary" align="center">
        {t('ui.passportDisclaimer')}
      </AppText>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ places list (all, or one region) */

export function CollectionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, theme } = useTheme();
  const params = useLocalSearchParams<{ region?: string }>();
  const { places, progress, loading } = usePassport();
  const [region, setRegion] = useState<string>(params.region ?? '');
  const regions = progress.collections.map((c) => c.region);
  const list = region === '' ? places : places.filter((p) => p.region === region);
  const done = region === '' ? progress.placesVisited : (progress.collections.find((c) => c.region === region)?.visited ?? 0);
  const total = region === '' ? progress.placesTotal : list.length;
  const fraction = total === 0 ? 0 : done / total;
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <View style={styles.header}>
        <AppText variant="title" display color="heading" accessibilityRole="header" numberOfLines={2} style={styles.grow}>
          {t('modules.passport.name')}
        </AppText>
      </View>

      {loading ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : (
        <>
          <View style={[styles.cover, styles.coverSlim]}>
            <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            {image ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Image source={image} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
                <LinearGradient colors={[deep, withAlpha(deep, 0.82), withAlpha(deep, 0)]} locations={[0.18, 0.4, 0.7]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
              </View>
            ) : null}
            <View pointerEvents="none" style={styles.coverFrame} />
            <View style={styles.coverText}>
              <AppText variant="bodyLarge" display color="onHero">
                {t('ui.ppCoverTitle')}
              </AppText>
              <AppText variant="caption" roboto color="onHero">
                {t('ui.passportCoverSub')}
              </AppText>
            </View>
          </View>

          <View style={[styles.progressCard, { backgroundColor: colors.card }]}>
            <View style={styles.grow}>
              <AppText variant="small" roboto color="textSecondary">
                {t('ui.ppBookTitle')}
              </AppText>
              <AppText variant="title" display color="heading">
                {t('ui.ppProgressOf', { done, total })}
              </AppText>
              <ProgressBar value={fraction} label={t('ui.ppBookTitle')} />
            </View>
          </View>

          {regions.length > 1 ? (
            <FilterChips
              tall
              label={t('ui.shrRegions')}
              value={region}
              onChange={setRegion}
              options={[{ value: '', label: t('ui.ppAllPlaces') }, ...regions.map((r) => ({ value: r, label: r }))]}
            />
          ) : null}

          {list.length === 0 ? <EmptyState art="templeArch" title={t('ui.passportNotFound')} body="" /> : null}
          {list.map((p) => {
            const visited = progress.firstVisit.has(p.id);
            return (
              <PlaceCard
                key={p.id}
                art={artForKey(p.id, PLACE_ART)}
                image={artwork(placeArtworkKey(p.id)) ?? artwork(stampArtworkKey(p.id)) ?? artwork(regionArtworkKey(p.region))}
                contain={artwork(placeArtworkKey(p.id)) === null && artwork(stampArtworkKey(p.id)) !== null}
                title={p.name}
                place={p.region}
                onPress={() => router.push({ pathname: '/passport/place', params: { id: p.id } } as never)}
                trailing={
                  <View
                    style={[styles.visitTag, { backgroundColor: visited ? mix(colors.card, colors.success, 0.16) : colors.primarySoft }]}
                    accessible
                    accessibilityLabel={visited ? t('ui.placeVisited') : t('ui.ppNotVisited')}
                  >
                    {visited ? <CircleCheck size={16} color={colors.success} /> : <Circle size={16} color={colors.primary} />}
                    <AppText variant="caption" roboto weight="medium" color={visited ? 'success' : 'primary'} maxScale={1.2}>
                      {visited ? t('ui.placeVisited') : t('ui.ppNotVisited')}
                    </AppText>
                  </View>
                }
              />
            );
          })}
        </>
      )}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ one place */

export function PlaceDetailsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { places, visits, progress, loading, reload } = usePassport();
  const markVisited = usePlaceVisitAction(reload);
  const place = places.find((p) => p.id === id);
  const mine = visits.filter((v) => v.placeId === id);

  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.placesTitle')} />
      {loading ? (
        <SkeletonLoader height={160} borderRadius={radius.xl} />
      ) : !place ? (
        <EmptyState art="templeArch" title={t('ui.passportNotFound')} body="" />
      ) : (
        <>
          <View style={[styles.placeCover, { backgroundColor: colors.primarySoft }]}>
            <Art name={artForKey(place.id, PLACE_ART)} width={140} />
          </View>
          <AppText variant="caption" weight="semibold" color="textSecondary">
            {place.region}
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            {place.name}
          </AppText>
          <View style={styles.tags}>
            {place.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
            {!place.reviewed ? <StatusPill label={t('ui.placeNotReviewed')} tone="neutral" /> : null}
            {progress.firstVisit.has(place.id) ? <StatusPill label={t('ui.placeVisited')} tone="success" /> : null}
          </View>
          <PrimaryButton label={t('ui.placeIVisited')} onPress={() => void markVisited(place)} />
          <AppText variant="caption" color="textSecondary">
            {t('ui.passportDisclaimer')}
          </AppText>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('ui.passportVisitsHere')}
          </AppText>
          {mine.length === 0 ? (
            <AppText variant="small" color="textSecondary">
              {t('ui.visitsEmpty')}
            </AppText>
          ) : (
            mine.map((v) => (
              <AppText key={v.id} variant="small" color="textSecondary">
                {`${v.visitedOn} · ${t('ui.visitSelfRecorded')}`}
              </AppText>
            ))
          )}
        </>
      )}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ history + scan */

export function PassportHistoryScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.passportHistory')} />
      <VisitsSection />
    </AppScreen>
  );
}

export function PassportScanScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.qrScan')} />
      <QrScannerPreview />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 4 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerButton: { width: 46, height: 46, borderRadius: 23 },
  cover: { height: 164, borderRadius: radius.xl, overflow: 'hidden', justifyContent: 'center' },
  coverSlim: { height: 130 },
  coverFrame: { position: 'absolute', top: 6, left: 6, right: 6, bottom: 6, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(230,200,133,0.7)' },
  coverText: { paddingHorizontal: 22, paddingVertical: 18, gap: spacing.sm, maxWidth: '62%' },
  statsStrip: { flexDirection: 'row', alignItems: 'stretch', borderRadius: radius.xl, paddingVertical: spacing.md },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  statDisc: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  statText: { flex: 1 },
  statDivider: { width: StyleSheet.hairlineWidth },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36 },
  regionDots: { flexDirection: 'row', justifyContent: 'space-between' },
  regionDot: { width: 64, alignItems: 'center', gap: spacing.xs + 2 },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  regionCards: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '3.5%', rowGap: spacing.sm + 2 },
  regionCard: { width: '31%', borderRadius: 18, overflow: 'hidden', paddingBottom: spacing.md },
  regionPic: { height: 84, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  regionStamp: { width: 70, height: 70 },
  regionBody: { paddingHorizontal: 10, paddingTop: 8, gap: 4 },
  tagline: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: 18, overflow: 'hidden' },
  taglineArt: { position: 'absolute', right: 0, bottom: 0, width: '58%', height: '100%', opacity: 0.7 },
  taglineLotus: { width: 38, height: 34 },
  taglineText: { flex: 1, maxWidth: '62%' },
  progressCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, padding: spacing.lg },
  placeCover: { borderRadius: radius.xxl, height: 160, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  visitTag: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, paddingHorizontal: 10, borderRadius: radius.pill },
});
