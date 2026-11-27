import * as Location from 'expo-location';
import { LocateFixed } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { classifyFix, type FixFreshness } from './fix-freshness';
import { BRAJ_FALLBACK_CENTER, BRAJ_FALLBACK_ZOOM, MAP_PROVIDER } from './map-config';
import { getMapLibre, identifyAppToTileProvider } from './maplibre';
import { PlacesLayer } from './PlacesLayer';

const log = createLogger('location-map');
/** The short refinement watch stops at this accuracy, or after the time limit. It never runs continuously. */
const GOOD_ACCURACY_M = 20;
const REFINE_LIMIT_MS = 25_000;
const VIEW_ZOOM = 17;

interface Shown {
  readonly lon: number;
  readonly lat: number;
  readonly freshness: FixFreshness;
  /** Horizontal accuracy radius in metres, when the phone reports one. */
  readonly accuracyM: number | null;
}
type Status = 'idle' | 'loading' | 'ready' | 'denied' | 'servicesOff' | 'failed';

/**
 * The map before a journey starts. It asks the phone for ONE position (no continuous watcher, no
 * background permission) and only after the person taps the button if permission is not yet
 * granted. A cached position that is not recent is labelled "last known", never shown as live.
 */
export function LocationMap({ height }: { height: number }) {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const ML = getMapLibre();
  const [status, setStatus] = useState<Status>('idle');
  const [shown, setShown] = useState<Shown | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const camera = useRef<CameraRef>(null);
  const lookup = useRef(0);
  const watcher = useRef<Location.LocationSubscription | null>(null);
  const limitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopWatch = useCallback(() => {
    watcher.current?.remove();
    watcher.current = null;
    if (limitTimer.current) clearTimeout(limitTimer.current);
    limitTimer.current = null;
  }, []);

  useEffect(() => {
    identifyAppToTileProvider(MAP_PROVIDER.userAgent, 'openfreemap\\.org');
  }, []);

  const locate = useCallback(async () => {
    const mine = ++lookup.current;
    stopWatch();
    setStatus('loading');
    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        if (mine === lookup.current) setStatus('servicesOff');
        return;
      }
      // A cached position is only a placeholder, clearly labelled, until a real reading arrives.
      const cached = await Location.getLastKnownPositionAsync();
      if (cached && mine === lookup.current) {
        const verdict = classifyFix(cached.timestamp, Date.now());
        if (verdict !== 'discard') {
          setShown({
            lon: cached.coords.longitude,
            lat: cached.coords.latitude,
            freshness: verdict,
            accuracyM: cached.coords.accuracy ?? null,
          });
        }
      }
      // High-accuracy GPS, refined until the fix is tight (or the time limit), then stopped.
      const subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 1000, distanceInterval: 0 },
        (loc) => {
          if (mine !== lookup.current) return;
          const verdict = classifyFix(loc.timestamp, Date.now());
          if (verdict === 'discard') return;
          setShown({
            lon: loc.coords.longitude,
            lat: loc.coords.latitude,
            freshness: verdict,
            accuracyM: loc.coords.accuracy ?? null,
          });
          setStatus('ready');
          if (loc.coords.accuracy !== null && loc.coords.accuracy <= GOOD_ACCURACY_M) stopWatch();
        },
      );
      if (mine !== lookup.current) {
        subscription.remove();
        return;
      }
      watcher.current = subscription;
      limitTimer.current = setTimeout(() => {
        stopWatch();
        setStatus((s) => (s === 'loading' ? 'failed' : s));
      }, REFINE_LIMIT_MS);
    } catch (error) {
      log.warn('could not read the current position', error);
      if (mine === lookup.current) setStatus('failed');
    }
  }, [stopWatch]);

  // Without asking: if permission is already granted, show the position straight away.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const p = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (!cancelled && p?.granted) void locate();
    })();
    return () => {
      cancelled = true;
      lookup.current += 1;
      stopWatch();
    };
  }, [locate, stopWatch]);

  const askAndLocate = async () => {
    const result = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (result?.granted) await locate();
    else setStatus('denied');
  };

  useEffect(() => {
    if (shown) {
      camera.current?.easeTo({ center: [shown.lon, shown.lat], zoom: VIEW_ZOOM, duration: 600 });
    }
  }, [shown]);

  const point = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: shown
        ? [
            {
              type: 'Feature',
              properties: { fresh: shown.freshness === 'fresh' },
              geometry: { type: 'Point', coordinates: [shown.lon, shown.lat] },
            },
          ]
        : [],
    }),
    [shown],
  );

  const ringBase =
    shown && shown.accuracyM !== null && shown.accuracyM > 0
      ? shown.accuracyM / (156543.03 * Math.cos((shown.lat * Math.PI) / 180))
      : null;

  const note =
    status === 'denied'
      ? t('ui.mapLocationDenied')
      : status === 'servicesOff'
        ? t('ui.mapLocationOff')
        : status === 'failed'
          ? t('ui.mapLocationFailed')
          : status === 'loading'
            ? t('ui.mapFinding')
            : shown?.freshness === 'stale'
              ? t('ui.mapLocationStale')
              : shown?.accuracyM !== null && shown !== null
                ? t('ui.mapAccuracy', { meters: Math.round(shown.accuracyM) })
                : null;
  const needsAsk = status === 'idle' || status === 'denied';

  if (!ML || mapFailed) {
    return (
      <AppText variant="small" color="textSecondary">
        {t('ui.mapUnavailableIdle')}
      </AppText>
    );
  }
  const { Map, Camera, GeoJSONSource, Layer } = ML;

  return (
    <View style={styles.wrap}>
      <View style={[styles.frame, { height, backgroundColor: colors.primarySoft }]}>
        <Map
          style={styles.fill}
          mapStyle={isDark ? MAP_PROVIDER.styles.dark : MAP_PROVIDER.styles.light}
          attribution={false}
          logo={false}
          compass={false}
          touchPitch={false}
          touchRotate={false}
          onDidFailLoadingMap={() => setMapFailed(true)}
        >
          <Camera
            ref={camera}
            minZoom={MAP_PROVIDER.minZoom}
            maxZoom={MAP_PROVIDER.maxZoom}
            initialViewState={{
              center: [BRAJ_FALLBACK_CENTER[0], BRAJ_FALLBACK_CENTER[1]],
              zoom: BRAJ_FALLBACK_ZOOM,
            }}
          />
          <PlacesLayer />
          <GeoJSONSource id="my-position" data={point}>
            {ringBase !== null ? (
              <Layer
                id="my-position-accuracy"
                type="circle"
                paint={{
                  // metres to pixels at every zoom: r = accuracy / (156543 * cos(lat) / 2^zoom)
                  'circle-radius': [
                    'interpolate',
                    ['exponential', 2],
                    ['zoom'],
                    0,
                    ringBase,
                    22,
                    ringBase * 4194304,
                  ],
                  'circle-color': colors.primary,
                  'circle-opacity': 0.12,
                  'circle-stroke-color': colors.primary,
                  'circle-stroke-width': 1,
                  'circle-stroke-opacity': 0.4,
                }}
              />
            ) : null}
            <Layer
              id="my-position-dot"
              type="circle"
              paint={{
                'circle-radius': 8,
                // a stale (last known) position is drawn hollow-looking and grey, never as a live fix
                'circle-color': ['case', ['get', 'fresh'], colors.primary, colors.textSecondary],
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 3,
              }}
            />
          </GeoJSONSource>
        </Map>
        <View style={[styles.attribution, { backgroundColor: colors.card }]} pointerEvents="none">
          <AppText variant="caption" color="textSecondary">
            {MAP_PROVIDER.attribution}
          </AppText>
        </View>
      </View>
      {note ? (
        <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
          {note}
        </AppText>
      ) : null}
      {needsAsk ? (
        <>
          <AppText variant="caption" color="textSecondary">
            {t('ui.mapLocationExplain')}
          </AppText>
          <SecondaryButton
            size="sm"
            label={t('ui.mapShowMyLocation')}
            icon={<LocateFixed size={18} color={colors.primary} />}
            onPress={() => void askAndLocate()}
          />
        </>
      ) : status === 'ready' || status === 'failed' || status === 'servicesOff' ? (
        <SecondaryButton
          size="sm"
          label={t('ui.mapShowMyLocation')}
          icon={<LocateFixed size={18} color={colors.primary} />}
          onPress={() => void locate()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  frame: { borderRadius: radius.xl, overflow: 'hidden' },
  fill: { flex: 1 },
  attribution: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    opacity: 0.92,
  },
});
