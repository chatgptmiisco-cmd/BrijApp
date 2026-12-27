import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, BadgeCheck, CircleCheck, Footprints, MapPin, ScanLine, Stamp } from 'lucide-react-native';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { FilterChips } from '@/components/discovery';
import { FormInput } from '@/components/FormInput';
import { ProgressBar, SkeletonLoader } from '@/components/Progress';
import { StatusPill } from '@/components/StatusPill';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { artForKey } from '@/features/shravan/story-view';
import { useYatraStore } from '@/stores/yatra-store';
import { artwork } from '@/theme/artwork';
import { placeArtworkKey, regionArtworkKey, stampArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebFormPage } from '@/web/ui/WebFormPage';
import { WebHero } from '@/web/ui/WebHero';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebStat } from '@/web/ui/WebStat';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { PLACE_ART, usePassport, usePlaceVisitAction, type PlaceView } from './PassportScreens';
import { VisitsSection } from './VisitsSection';
import { listScans, parseCheckinQr, saveScan, type QrScan } from './qr';
import { type Visit } from './visits-sql';

const log = createLogger('passport-web');

/* ------------------------------------------------------------------------------------------ stamps */

function useStampArt(place: Pick<PlaceView, 'id' | 'region'>) {
  const stamp = artwork(stampArtworkKey(place.id));
  const photo = artwork(placeArtworkKey(place.id));
  const region = artwork(regionArtworkKey(place.region));
  return { source: stamp ?? photo ?? region, contain: stamp !== null && photo === null };
}

/** The stamp picture of a place (its stamp, its photo or its region's painting), greyed until the place is visited. */
function StampPicture({ place, visited, size }: { place: PlaceView; visited: boolean; size: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { source, contain } = useStampArt(place);
  const dim = visited ? null : ({ filter: 'grayscale(1)', opacity: 0.5 } as never);
  return (
    <View accessible accessibilityLabel={t('web.passport.stampOf', { name: place.name })} style={[styles.pic, { height: size, backgroundColor: colors.primarySoft }]}>
      {source ? (
        <Image source={source} contentFit={contain ? 'contain' : 'cover'} accessible={false} style={[contain ? { width: size * 0.8, height: size * 0.8 } : StyleSheet.absoluteFill, dim]} />
      ) : (
        <View style={dim}>
          <Art name={artForKey(place.id, PLACE_ART)} width={Math.round(size * 0.55)} />
        </View>
      )}
    </View>
  );
}

function VisitTag({ visited }: { visited: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return visited ? (
    <View style={styles.tag}>
      <CircleCheck size={16} color={colors.success} />
      <AppText variant="caption" weight="semibold" color="success">
        {t('ui.placeVisited')}
      </AppText>
    </View>
  ) : (
    <AppText variant="caption" color="textSecondary">
      {t('ui.ppNotVisited')}
    </AppText>
  );
}

function StampTile({ place, visited, selected, onPress }: { place: PlaceView; visited: boolean; selected?: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={`${place.name}. ${place.region}. ${visited ? t('ui.placeVisited') : t('ui.ppNotVisited')}`}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.tile,
        { backgroundColor: colors.card, borderColor: selected ? colors.primary : colors.separator, borderWidth: selected ? 2 : 1 },
        { transitionProperty: 'transform, box-shadow', transitionDuration: '180ms', transform: [{ translateY: hovered ? -3 : 0 }] } as never,
        hovered && ({ boxShadow: '0 14px 30px rgba(60,20,20,0.14)' } as never),
        focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
      ]}
    >
      <StampPicture place={place} visited={visited} size={150} />
      <View style={styles.tileBody}>
        <AppText display variant="bodyLarge" color="heading" numberOfLines={2}>
          {place.name}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {place.region}
        </AppText>
        <VisitTag visited={visited} />
      </View>
    </WebPressable>
  );
}

function PlacesSkeleton() {
  const { t } = useTranslation();
  return (
    <View accessibilityLabel={t('web.passport.loading')} style={styles.skeletons}>
      <SkeletonLoader height={150} borderRadius={24} />
      <SkeletonLoader height={150} borderRadius={24} />
    </View>
  );
}

/** A place in detail: stamp, region, status, "I visited" and the person's own visits. Shared by the book's side panel and the place page. */
function PlaceDetailPanel({ place, visited, visits, onMark, onOpen }: { place: PlaceView; visited: boolean; visits: readonly Visit[]; onMark: () => void; onOpen?: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel padding={24} style={styles.detail}>
      <StampPicture place={place} visited={visited} size={200} />
      <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(2) }}>
        {place.region.toUpperCase()}
      </AppText>
      <AppText display variant="headline" color="heading" role="heading" aria-level={2}>
        {place.name}
      </AppText>
      {visited ? <StatusPill label={t('ui.placeVisited')} tone="success" /> : null}
      <View style={styles.actionRow}>
        <WebButton icon={Stamp} label={t('ui.placeIVisited')} onPress={onMark} />
        {onOpen ? <WebButton kind="quiet" label={t('web.passport.openPlace')} onPress={onOpen} /> : null}
      </View>
      <AppText variant="caption" color="textSecondary">
        {t('ui.passportDisclaimer')}
      </AppText>
      <AppText display variant="subtitle" color="heading" role="heading" aria-level={3}>
        {t('ui.passportVisitsHere')}
      </AppText>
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
    </Panel>
  );
}

/* ------------------------------------------------------------------------------------------ home */

export function PassportHomeWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isMobile, columns } = useBreakpoint();
  const { places, progress, loading } = usePassport();
  const journeys = useYatraStore((s) => s.saved.length);
  const percent = progress.placesTotal === 0 ? 0 : Math.round((progress.placesVisited / progress.placesTotal) * 100);
  const wall = places.slice(0, columns >= 4 ? 8 : columns === 3 ? 6 : 4);

  return (
    <WebPage>
      <TourTarget id="passport.cover">
        <WebHero
          minHeight={380}
          image={artwork('homeHero')}
          kicker={t('web.passport.kicker')}
          title={t('ui.ppCoverTitle')}
          body={t('ui.ppSub')}
          actions={
            <>
              <TourTarget id="passport.add">
                <WebButton kind="gold" icon={Stamp} label={t('ui.ppAdd')} onPress={() => router.push('/passport/history' as never)} />
              </TourTarget>
              <TourTarget id="passport.history">
                <WebButton kind="glass" label={t('ui.passportHistory')} onPress={() => router.push('/passport/history' as never)} />
              </TourTarget>
            </>
          }
          extra={<GuideHelpButton tourId="passport" onHero />}
        />
      </TourTarget>
      <GuideOffer tourId="passport" />

      <TourTarget id="passport.stats">
        <Reveal>
          <Grid columns={isMobile ? 1 : 3} gap={16}>
            <WebStat icon={MapPin} label={t('ui.passportPlacesVisited')} value={`${progress.placesVisited} / ${progress.placesTotal}`} />
            <WebStat icon={Footprints} label={t('ui.passportJourneys')} value={String(journeys)} />
            <WebStat icon={BadgeCheck} label={t('ui.passportCompletion')} value={`${percent}%`} />
          </Grid>
        </Reveal>
      </TourTarget>

      {loading ? (
        <PlacesSkeleton />
      ) : progress.collections.length === 0 ? (
        <WebEmpty icon={Stamp} title={t('ui.contentEmptyHint')} />
      ) : (
        <>
          <View style={styles.block}>
            <TourTarget id="passport.collection">
              <SectionHead kicker={t('web.passport.kicker')} title={t('ui.ppByRegion')} subtitle={t('web.passport.regionsSub')} action={t('ui.ppViewAll')} onAction={() => router.push('/passport/collection' as never)} />
            </TourTarget>
            <Grid columns={isMobile ? 1 : Math.min(columns, 3)} gap={20}>
              {progress.collections.map((c) => {
                const first = places.find((p) => p.region === c.region);
                const stamp = first ? artwork(stampArtworkKey(first.id)) : null;
                const photo = artwork(regionArtworkKey(c.region));
                return (
                  <WebPressable
                    key={c.region}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.region}. ${t('ui.ppProgressOf', { done: c.visited, total: c.total })}`}
                    onPress={() => router.push({ pathname: '/passport/collection', params: { region: c.region } } as never)}
                    style={({ hovered, focused }) => [
                      styles.region,
                      { backgroundColor: colors.card, borderColor: colors.separator },
                      { transitionProperty: 'transform, box-shadow', transitionDuration: '180ms', transform: [{ translateY: hovered ? -3 : 0 }] } as never,
                      hovered && ({ boxShadow: '0 14px 30px rgba(60,20,20,0.14)' } as never),
                      focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
                    ]}
                  >
                    <View style={[styles.regionPic, { backgroundColor: colors.primarySoft }]}>
                      {photo ? (
                        <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
                      ) : stamp ? (
                        <Image source={stamp} style={styles.regionStamp} contentFit="contain" accessible={false} />
                      ) : (
                        <Art name={artForKey(c.region, PLACE_ART)} width={90} />
                      )}
                    </View>
                    <View style={styles.regionBody}>
                      <AppText display variant="title" color="heading" numberOfLines={2}>
                        {c.region}
                      </AppText>
                      <AppText variant="small" color="textSecondary">
                        {t('ui.ppProgressOf', { done: c.visited, total: c.total })}
                      </AppText>
                      <ProgressBar value={c.fraction} label={c.region} />
                    </View>
                  </WebPressable>
                );
              })}
            </Grid>
          </View>

          <View style={styles.block}>
            <SectionHead kicker={t('web.passport.kicker')} title={t('web.passport.stampWall')} subtitle={t('web.passport.stampWallSub')} action={t('ui.ppViewAll')} onAction={() => router.push('/passport/collection' as never)} />
            <Grid columns={isMobile ? 2 : Math.min(columns + 1, 4)} gap={isMobile ? 12 : 20}>
              {wall.map((p) => (
                <StampTile key={p.id} place={p} visited={progress.firstVisit.has(p.id)} onPress={() => router.push({ pathname: '/passport/place', params: { id: p.id } } as never)} />
              ))}
            </Grid>
          </View>
        </>
      )}

      <AppText variant="caption" color="textSecondary" align="center">
        {t('ui.passportDisclaimer')}
      </AppText>
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ collection */

export function CollectionWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isMobile, isWide, bp } = useBreakpoint();
  const params = useLocalSearchParams<{ region?: string }>();
  const { places, visits, progress, loading, reload } = usePassport();
  const markVisited = usePlaceVisitAction(reload);
  const [region, setRegion] = useState<string>(params.region ?? '');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const regions = progress.collections.map((c) => c.region);
  const q = query.trim().toLowerCase();
  const list = places.filter((p) => (region === '' || p.region === region) && (q === '' || p.name.toLowerCase().includes(q) || p.region.toLowerCase().includes(q)));
  const done = region === '' ? progress.placesVisited : (progress.collections.find((c) => c.region === region)?.visited ?? 0);
  const total = region === '' ? progress.placesTotal : places.filter((p) => p.region === region).length;
  const selected = isWide ? (list.find((p) => p.id === selectedId) ?? undefined) : undefined;
  const cols = bp === 'wide' ? 3 : 2;

  const grid = (
    <View style={styles.gridCol}>
      {list.length === 0 ? (
        <WebEmpty icon={Stamp} title={q ? t('web.passport.noMatch') : t('ui.passportNotFound')} />
      ) : (
        <Grid columns={cols} gap={isMobile ? 12 : 20}>
          {list.map((p) => (
            <StampTile
              key={p.id}
              place={p}
              visited={progress.firstVisit.has(p.id)}
              selected={selected?.id === p.id}
              onPress={() => (isWide ? setSelectedId(p.id) : router.push({ pathname: '/passport/place', params: { id: p.id } } as never))}
            />
          ))}
        </Grid>
      )}
    </View>
  );

  return (
    <WebPage>
      <WebPageHead
        kicker={t('web.passport.kicker')}
        title={t('ui.ppBookTitle')}
        lead={t('web.passport.collectionLead')}
        actions={<WebButton kind="quiet" label={t('ui.passportHistory')} onPress={() => router.push('/passport/history' as never)} />}
      />
      {loading ? (
        <PlacesSkeleton />
      ) : (
        <>
          <Panel padding={isMobile ? 16 : 24} style={styles.filters}>
            <View style={styles.progressRow}>
              <View style={styles.progressText}>
                <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(2) }}>
                  {t('ui.ppBookTitle').toUpperCase()}
                </AppText>
                <AppText display variant="headline" color="heading">
                  {t('ui.ppProgressOf', { done, total })}
                </AppText>
              </View>
              <View style={styles.search}>
                <FormInput label={t('web.passport.searchLabel')} value={query} onChangeText={setQuery} maxLength={60} />
              </View>
            </View>
            <ProgressBar value={total === 0 ? 0 : done / total} label={t('ui.ppBookTitle')} />
            {regions.length > 1 ? (
              <FilterChips tall label={t('ui.shrRegions')} value={region} onChange={setRegion} options={[{ value: '', label: t('ui.ppAllPlaces') }, ...regions.map((r) => ({ value: r, label: r }))]} />
            ) : null}
            <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
              {t('web.passport.placesCount', { count: list.length })}
            </AppText>
          </Panel>
          {isWide ? (
            <View style={styles.cols}>
              {grid}
              <View style={[styles.side, { borderColor: colors.separator }]}>
                {selected ? (
                  <PlaceDetailPanel
                    place={selected}
                    visited={progress.firstVisit.has(selected.id)}
                    visits={visits.filter((v) => v.placeId === selected.id)}
                    onMark={() => void markVisited(selected)}
                    onOpen={() => router.push({ pathname: '/passport/place', params: { id: selected.id } } as never)}
                  />
                ) : (
                  <WebEmpty icon={Stamp} title={t('web.passport.selectTitle')} body={t('web.passport.selectBody')} />
                )}
              </View>
            </View>
          ) : (
            grid
          )}
        </>
      )}
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ place */

export function PlaceDetailsWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { places, visits, progress, loading, reload } = usePassport();
  const markVisited = usePlaceVisitAction(reload);
  const place = places.find((p) => p.id === id);

  return (
    <WebPage maxWidth={920}>
      <View style={styles.crumb}>
        <WebPressable
          accessibilityRole="link"
          accessibilityLabel={t('web.passport.backToBook')}
          onPress={() => router.navigate('/passport/collection' as never)}
          style={({ hovered, focused }) => [styles.back, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}` } as never)]}
        >
          <ArrowLeft size={18} color={colors.primary} />
          <AppText variant="button" weight="bold" color="primary">
            {t('web.passport.backToBook')}
          </AppText>
        </WebPressable>
      </View>
      {loading ? (
        <PlacesSkeleton />
      ) : !place ? (
        <WebEmpty icon={Stamp} title={t('ui.passportNotFound')} actionLabel={t('web.passport.backToBook')} onAction={() => router.navigate('/passport/collection' as never)} />
      ) : (
        <>
          <WebPageHead kicker={place.region} title={place.name} lead={t('web.passport.placeLead')} />
          <PlaceDetailPanel place={place} visited={progress.firstVisit.has(place.id)} visits={visits.filter((v) => v.placeId === place.id)} onMark={() => void markVisited(place)} />
        </>
      )}
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ history */

export function PassportHistoryWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <WebFormPage
      title={t('ui.passportHistory')}
      lead={t('web.passport.historyLead')}
      aside={
        <Panel padding={20}>
          <AppText display variant="subtitle" color="heading">
            {t('web.passport.historyAsideTitle')}
          </AppText>
          <AppText variant="small" serif color="textSecondary" style={styles.asideBody}>
            {t('web.passport.historyAsideBody')}
          </AppText>
          <View style={styles.asideBody}>
            <WebButton kind="quiet" icon={Stamp} label={t('web.passport.openBook')} onPress={() => router.navigate('/passport/collection' as never)} />
          </View>
          <AppText variant="caption" color="textSecondary" style={styles.asideBody}>
            {t('ui.passportDisclaimer')}
          </AppText>
        </Panel>
      }
    >
      <VisitsSection />
    </WebFormPage>
  );
}

/* ------------------------------------------------------------------------------------------ scan */

interface DetectorLike {
  detect(source: unknown): Promise<readonly { rawValue: string }[]>;
}
type DetectorCtor = new (options?: { formats?: string[] }) => DetectorLike;
interface StreamLike {
  getTracks(): { stop(): void }[];
}
interface BrowserCapabilities {
  BarcodeDetector?: DetectorCtor;
  isSecureContext?: boolean;
  navigator?: { mediaDevices?: { getUserMedia?: (constraints: unknown) => Promise<StreamLike> } };
}
interface VideoLike {
  srcObject: unknown;
  play(): Promise<void> | void;
}

/** Plays the camera stream in the page's video element. */
async function attachStream(el: VideoLike, media: StreamLike): Promise<void> {
  el.srcObject = media;
  await el.play();
}

function cameraSupport(): 'ok' | 'insecure' | 'unsupported' {
  const g = globalThis as unknown as BrowserCapabilities;
  if (typeof g.BarcodeDetector !== 'function' || typeof g.navigator?.mediaDevices?.getUserMedia !== 'function') return 'unsupported';
  return g.isSecureContext === false ? 'insecure' : 'ok';
}

type Outcome = null | 'saved' | 'duplicate' | 'invalid';

export function PassportScanWebScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const support = cameraSupport();
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [camError, setCamError] = useState<null | 'denied' | 'nodevice'>(null);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [scans, setScans] = useState<QrScan[]>([]);
  const [code, setCode] = useState('');
  const handled = useRef(false);
  const stream = useRef<StreamLike | null>(null);
  const [video, setVideo] = useState<VideoLike | null>(null);

  const reload = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setScans(await listScans(db, owner.id, 10));
    } catch (error) {
      log.warn('could not read scans', error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const rows = await listScans(db, owner.id, 10);
        if (!cancelled) setScans(rows);
      } catch (error) {
        log.warn('could not read scans', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    setScanning(false);
  }, []);

  // Same rules as the phone: a recognised code is stored as pending, never as a visit, and no link is opened from a code.
  const onScanned = useCallback(
    async (data: string) => {
      if (handled.current) return;
      handled.current = true;
      stopCamera();
      const parsed = parseCheckinQr(data);
      if (!parsed.ok) {
        setOutcome('invalid');
        return;
      }
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const result = await saveScan(db, owner.id, { id: randomUUID(), placeCode: parsed.placeCode, token: parsed.token, scannedAt: new Date().toISOString() });
        setOutcome(result === 'SAVED' ? 'saved' : 'duplicate');
        setCode('');
        await reload();
      } catch (error) {
        log.warn('could not save the scan', error);
        setOutcome('invalid');
      }
    },
    [reload, stopCamera],
  );

  const startCamera = async () => {
    const g = globalThis as unknown as BrowserCapabilities;
    setCamError(null);
    setOutcome(null);
    setStarting(true);
    try {
      const media = await g.navigator!.mediaDevices!.getUserMedia!({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      handled.current = false;
      stream.current = media;
      setScanning(true);
    } catch (error) {
      setCamError((error as { name?: string } | null)?.name === 'NotFoundError' ? 'nodevice' : 'denied');
    } finally {
      setStarting(false);
    }
  };

  // Attach the camera to the video element and read frames until a code is found (or the camera is stopped).
  useEffect(() => {
    if (!scanning) return;
    const Detector = (globalThis as unknown as BrowserCapabilities).BarcodeDetector;
    const el = video;
    if (!Detector || !el || !stream.current) return;
    void attachStream(el, stream.current).catch(() => undefined);
    const detector = new Detector({ formats: ['qr_code'] });
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (stopped) return;
      try {
        const found = await detector.detect(el);
        if (found[0]?.rawValue) {
          void onScanned(found[0].rawValue);
          return;
        }
      } catch {
        // a frame that cannot be read is skipped
      }
      timer = setTimeout(() => void tick(), 300);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [scanning, video, onScanned]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const noCamera = support !== 'ok';

  return (
    <WebFormPage
      title={t('ui.qrScan')}
      lead={t('web.passport.scanLead')}
      aside={
        <>
          <Panel padding={20}>
            <AppText display variant="subtitle" color="heading">
              {t('web.passport.recentHeading')}
            </AppText>
            {scans.length === 0 ? (
              <AppText variant="small" color="textSecondary" style={styles.asideBody}>
                {t('web.passport.noScans')}
              </AppText>
            ) : (
              scans.map((s) => (
                <AppText key={s.id} variant="small" color="textSecondary" style={styles.asideBody}>
                  {`${new Date(s.scannedAt).toLocaleString()} · ${s.placeCode} · ${t('ui.qrStatusPending')}`}
                </AppText>
              ))
            )}
          </Panel>
          <Panel padding={20}>
            <AppText variant="small" serif color="textSecondary">
              {t('web.passport.scanHonest')}
            </AppText>
          </Panel>
        </>
      }
    >
      <AppText color="textSecondary">{t('ui.qrExplain')}</AppText>

      {noCamera ? (
        <WebEmpty icon={ScanLine} title={t('web.passport.scanNoCameraTitle')} body={support === 'insecure' ? t('web.passport.scanInsecureBody') : t('web.passport.scanNoCameraBody')} />
      ) : scanning ? (
        <View style={styles.scanner}>
          <View style={[styles.camera, { backgroundColor: colors.primarySoft }]}>
            {createElement('video', {
              ref: (node: unknown) => setVideo(node as VideoLike | null),
              muted: true,
              playsInline: true,
              autoPlay: true,
              'aria-label': t('web.passport.scanLooking'),
              style: { width: '100%', height: '100%', objectFit: 'cover' },
            })}
          </View>
          <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
            {t('web.passport.scanLooking')}
          </AppText>
          <WebButton kind="quiet" label={t('web.passport.scanStop')} onPress={stopCamera} />
        </View>
      ) : (
        <WebButton icon={ScanLine} label={starting ? t('web.passport.scanStarting') : t('web.passport.scanCamera')} disabled={starting} onPress={() => void startCamera()} />
      )}
      {camError ? (
        <AppText color="warning" accessibilityLiveRegion="polite">
          {camError === 'nodevice' ? t('web.passport.scanNoDevice') : t('web.passport.scanDenied')}
        </AppText>
      ) : null}

      <View role="group" aria-label={t('web.passport.manualHeading')} style={styles.manual}>
        <AppText display variant="subtitle" color="heading" role="heading" aria-level={2}>
          {t('web.passport.manualHeading')}
        </AppText>
        <FormInput label={t('web.passport.manualLabel')} value={code} onChangeText={setCode} maxLength={700} />
        <AppText variant="caption" color="textSecondary">
          {t('web.passport.manualHint')}
        </AppText>
        <WebButton
          kind="quiet"
          label={t('web.passport.manualSave')}
          disabled={code.trim() === ''}
          onPress={() => {
            handled.current = false;
            void onScanned(code);
          }}
        />
      </View>

      {outcome === 'saved' ? (
        <View style={[styles.result, { backgroundColor: colors.primarySoft }]} accessibilityLiveRegion="polite">
          <AppText variant="bodyLarge" weight="bold">
            {t('ui.qrPendingTitle')}
          </AppText>
          <AppText color="textSecondary">{t('ui.qrPendingBody')}</AppText>
        </View>
      ) : null}
      {outcome === 'duplicate' ? <AppText color="textSecondary" accessibilityLiveRegion="polite">{t('ui.qrDuplicate')}</AppText> : null}
      {outcome === 'invalid' ? <AppText color="error" accessibilityLiveRegion="polite">{t('ui.qrInvalid')}</AppText> : null}
    </WebFormPage>
  );
}

const styles = StyleSheet.create({
  pic: { borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tile: { borderRadius: 24, overflow: 'hidden', cursor: 'pointer' as never },
  tileBody: { padding: 14, gap: 4 },
  skeletons: { gap: 14 },
  detail: { gap: 12 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  block: { gap: 24 },
  region: { borderRadius: 24, borderWidth: 1, overflow: 'hidden', cursor: 'pointer' as never },
  regionPic: { height: 150, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  regionStamp: { width: 110, height: 110 },
  regionBody: { padding: 18, gap: 8 },
  gridCol: { flex: 1, minWidth: 0 },
  cols: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  side: { width: 380, flexShrink: 0 },
  filters: { gap: 14 },
  progressRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  progressText: { gap: 4, flexGrow: 1 },
  search: { flexGrow: 1, flexBasis: 260, maxWidth: 420 },
  crumb: { flexDirection: 'row' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, cursor: 'pointer' as never },
  asideBody: { marginTop: 8 },
  scanner: { gap: 12 },
  camera: { height: 360, borderRadius: 24, overflow: 'hidden' },
  manual: { gap: 12, marginTop: 8 },
  result: { borderRadius: 20, padding: 20, gap: 8 },
});
