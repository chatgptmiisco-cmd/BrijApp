import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Footprints, Landmark, MapPin, QrCode, Stamp, Star, type LucideIcon } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { DevotionalHero } from '@/components/DevotionalHero';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { ArtThumb, MediaRow } from '@/components/discovery';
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
import { artForKey } from '@/features/shravan/story-view';
import { artwork } from '@/theme/artwork';
import { regionArtworkKey, stampArtworkKey } from '@/theme/artwork-keys';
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
      <Icon size={20} color={colors.primary} />
      <AppText variant="bodyLarge" weight="bold" numberOfLines={1} maxScale={1.3}>
        {value}
      </AppText>
      <AppText variant="caption" color="textSecondary" numberOfLines={2} align="center" maxScale={1.3}>
        {label}
      </AppText>
    </View>
  );
}

function StampCircle({ id, name, collected }: { id: string; name: string; collected: boolean }) {
  const { colors } = useTheme();
  const Icon = collected ? Stamp : Landmark;
  const ownStamp = artwork(stampArtworkKey(id));
  const stampImage = ownStamp ?? (collected ? artwork('stamp.default') : null);
  return (
    <View style={styles.stamp} accessible accessibilityLabel={`${name}${collected ? '' : ''}`}>
      <View
        style={[
          styles.stampDisc,
          collected
            ? { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 2 }
            : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, opacity: 0.7 },
        ]}
      >
        {stampImage ? (
          // a place's own stamp is shown faded until it is collected, so collected and not yet collected differ
          <Image source={stampImage} style={[styles.stampImage, !collected && styles.stampPending]} contentFit="contain" accessible={false} />
        ) : (
          <Icon size={26} color={collected ? colors.primary : colors.textSecondary} />
        )}
      </View>
      <AppText variant="caption" color="textSecondary" align="center" numberOfLines={2}>
        {name}
      </AppText>
    </View>
  );
}

/* ------------------------------------------------------------------ home (cover, collections, stamps) */

export function PassportHome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { places, progress, loading } = usePassport();
  const journeys = useYatraStore((s) => s.saved.length);

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader
        title={t('modules.passport.name')}
        back
        trailing={<IconButton icon={QrCode} accessibilityLabel={t('ui.qrScan')} onPress={() => router.push('/passport/scan' as never)} />}
      />
      <DevotionalHero
        artworkKey="passportCover"
        fallbackArt="templeArch"
        title={t('modules.passport.name')}
        subtitle={t('ui.passportCoverSub')}
        minHeight={176}
      />
      <View style={[styles.statsStrip, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <PassportStat icon={MapPin} value={`${progress.placesVisited} / ${progress.placesTotal}`} label={t('ui.passportPlacesVisited')} />
        <View style={[styles.statDivider, { backgroundColor: colors.separator }]} />
        <PassportStat icon={Footprints} value={String(journeys)} label={t('ui.passportJourneys')} />
        <View style={[styles.statDivider, { backgroundColor: colors.separator }]} />
        <PassportStat
          icon={Star}
          value={progress.placesTotal === 0 ? '0%' : `${Math.round((progress.placesVisited / progress.placesTotal) * 100)}%`}
          label={t('ui.passportCompletion')}
        />
      </View>

      {places.some((p) => p.sample) ? <StatusPill label={t('ui.passportSampleShort')} tone="warning" /> : null}

      <AppText variant="subtitle" accessibilityRole="header">
        {t('ui.passportCollections')}
      </AppText>
      {loading ? (
        <SkeletonLoader height={72} borderRadius={radius.xl} />
      ) : progress.collections.length === 0 ? (
        <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText>
      ) : (
        progress.collections.map((c) => (
          <PressableScale
            key={c.region}
            onPress={() => router.push({ pathname: '/passport/collection', params: { region: c.region } } as never)}
            accessibilityRole="button"
            accessibilityLabel={`${c.region}. ${t('ui.placesProgress', { done: c.visited, total: c.total })}`}
            style={styles.collection}
          >
            <ArtThumb art={artForKey(c.region, PLACE_ART)} image={artwork(regionArtworkKey(c.region))} size={64} />
            <View style={styles.grow}>
              <AppText weight="bold">{c.region}</AppText>
              <AppText variant="small" color="textSecondary">
                {t('ui.placesProgress', { done: c.visited, total: c.total })}
              </AppText>
              <ProgressBar value={c.fraction} label={c.region} />
            </View>
          </PressableScale>
        ))
      )}

      {places.length > 0 ? (
        <>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('ui.passportStamps')}
          </AppText>
          <View style={styles.stampGrid}>
            {places.slice(0, 9).map((p) => (
              <StampCircle key={p.id} id={p.id} name={p.name} collected={progress.firstVisit.has(p.id)} />
            ))}
          </View>
        </>
      ) : null}

      <SecondaryButton label={t('ui.passportHistory')} onPress={() => router.push('/passport/history' as never)} />
      <AppText variant="caption" color="textSecondary" align="center">
        {t('ui.passportDisclaimer')}
      </AppText>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ one collection */

export function CollectionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { region } = useLocalSearchParams<{ region?: string }>();
  const { places, progress, loading, reload } = usePassport();
  const markVisited = usePlaceVisitAction(reload);
  const collection = progress.collections.find((c) => c.region === region);
  const list = places.filter((p) => p.region === region);

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={region ?? t('ui.passportCollections')} back />
      {loading ? (
        <SkeletonLoader height={72} borderRadius={radius.xl} />
      ) : !collection ? (
        <EmptyState art="templeArch" title={t('ui.passportNotFound')} body="" />
      ) : (
        <>
          <View style={styles.collectionHead}>
            <AppText variant="small" color="textSecondary">
              {t('ui.placesProgress', { done: collection.visited, total: collection.total })}
            </AppText>
            <ProgressBar value={collection.fraction} label={region ?? ''} />
          </View>
          {list.map((p) => {
            const when = progress.firstVisit.get(p.id);
            return (
              <MediaRow
                key={p.id}
                art={artForKey(p.id, PLACE_ART)}
                title={p.name}
                subtitle={when ? `${t('ui.placeVisited')} ${when}` : t('ui.passportNotYet')}
                onPress={() => router.push({ pathname: '/passport/place', params: { id: p.id } } as never)}
                trailing={
                  when ? (
                    <Check size={22} color={colors.success} />
                  ) : (
                    <SecondaryButton size="sm" label={t('ui.placeIVisited')} onPress={() => void markVisited(p)} />
                  )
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
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.placesTitle')} back />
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
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.passportHistory')} back />
      <VisitsSection />
    </AppScreen>
  );
}

export function PassportScanScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('ui.qrScan')} back />
      <QrScannerPreview />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 4 },
  statsStrip: { flexDirection: 'row', alignItems: 'stretch', borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, paddingVertical: spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: spacing.xs },
  statDivider: { width: StyleSheet.hairlineWidth },
  collection: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  collectionHead: { gap: spacing.sm },
  stampGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stamp: { width: 88, alignItems: 'center', gap: 4 },
  stampImage: { width: 60, height: 60 },
  stampPending: { opacity: 0.3 },
  stampDisc: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  placeCover: { borderRadius: radius.xxl, height: 160, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
