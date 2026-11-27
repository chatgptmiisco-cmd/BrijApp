import { LocateFixed, Maximize2 } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { loadTrace, type Trace } from '@/features/yatra/track-trace';
import { TrackTrace } from '@/features/yatra/TrackTrace';
import { useTheme } from '@/theme/ThemeProvider';
import { BRAJ_FALLBACK_CENTER, BRAJ_FALLBACK_ZOOM, MAP_PROVIDER } from './map-config';
import { getMapLibre, identifyAppToTileProvider } from './maplibre';
import { PlacesLayer } from './PlacesLayer';
import { buildRouteFeatures, routeBounds } from './route-geometry';

const log = createLogger('journey-map');
const EMPTY: Trace = { segments: [], pointCount: 0 };
/** Points loaded for DRAWING only; the stored journey and its distance are never changed by this. */
const MAX_DRAW_POINTS = 3000;
const FOLLOW_ZOOM = 17;

/**
 * Draws a journey (live or saved) on a MapLibre map from the REAL stored GPS points.
 *
 * The map is presentation only: it never starts location, never measures distance and never decides
 * when a journey ends. If the native module is missing or the basemap fails to load, the same points
 * are drawn by the route-only canvas (TrackTrace) so the journey stays visible and controllable.
 */
export function JourneyMap({
  ownerId,
  sessionId,
  pointVersion,
  height,
  live,
}: {
  ownerId: string;
  sessionId: string;
  /** Changes whenever new points were stored. */
  pointVersion: number;
  height: number;
  /** True while recording: the camera follows the newest point until the person moves the map. */
  live: boolean;
}) {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const ML = getMapLibre();
  const [trace, setTrace] = useState<Trace>(EMPTY);
  const [failed, setFailed] = useState(false);
  const [following, setFollowing] = useState(live);
  const camera = useRef<CameraRef>(null);
  const fitted = useRef(false);

  useEffect(() => {
    identifyAppToTileProvider(MAP_PROVIDER.userAgent, 'openfreemap\\.org');
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { db } = await getDatabase();
        const loaded = await loadTrace(db, ownerId, sessionId, MAX_DRAW_POINTS);
        if (!cancelled) setTrace(loaded);
      } catch (error) {
        log.warn('could not load the route for the map', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ownerId, sessionId, pointVersion]);

  const features = useMemo(() => buildRouteFeatures(trace), [trace]);
  const bounds = useMemo(() => routeBounds(features), [features]);
  const markers = useMemo<GeoJSON.FeatureCollection>(() => {
    const out: GeoJSON.Feature[] = [];
    if (features.start) {
      out.push({
        type: 'Feature',
        properties: { kind: 'start' },
        geometry: { type: 'Point', coordinates: [features.start[0], features.start[1]] },
      });
    }
    if (features.end) {
      out.push({
        type: 'Feature',
        properties: { kind: live ? 'here' : 'end' },
        geometry: { type: 'Point', coordinates: [features.end[0], features.end[1]] },
      });
    }
    return { type: 'FeatureCollection', features: out };
  }, [features, live]);

  const fit = useCallback(() => {
    if (!bounds) return;
    camera.current?.fitBounds([bounds[0][0], bounds[0][1], bounds[1][0], bounds[1][1]], {
      padding: { top: 32, right: 32, bottom: 32, left: 32 },
      duration: 400,
    });
  }, [bounds]);

  // Saved journeys: fit the whole route once. Live: follow the newest point while following.
  useEffect(() => {
    if (!bounds) return;
    if (!live) {
      if (!fitted.current) {
        fitted.current = true;
        fit();
      }
      return;
    }
    if (following && features.end) {
      camera.current?.easeTo({
        center: [features.end[0], features.end[1]],
        zoom: FOLLOW_ZOOM,
        duration: 600,
      });
    }
  }, [bounds, features.end, following, live, fit]);

  if (!ML || failed) {
    return (
      <View style={styles.wrap}>
        <AppText variant="small" color="textSecondary">
          {t('ui.mapUnavailable')}
        </AppText>
        <TrackTrace ownerId={ownerId} sessionId={sessionId} pointVersion={pointVersion} height={height} />
      </View>
    );
  }

  const { Map, Camera, GeoJSONSource, Layer } = ML;
  // Always rendered (empty when there is no route yet): MapLibre drops empty children, which would shift ids.
  const route: GeoJSON.GeoJSON = features.line ?? { type: 'FeatureCollection', features: [] };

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
          onDidFailLoadingMap={() => setFailed(true)}
          onRegionDidChange={(e) => {
            if (live && e.nativeEvent.userInteraction) setFollowing(false);
          }}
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
          <GeoJSONSource id="journey-route" data={route}>
            <Layer
              id="journey-route-casing"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{ 'line-color': '#FFFFFF', 'line-width': 8, 'line-opacity': 0.9 }}
            />
            <Layer
              id="journey-route-line"
              type="line"
              layout={{ 'line-cap': 'round', 'line-join': 'round' }}
              paint={{ 'line-color': colors.primary, 'line-width': 5 }}
            />
          </GeoJSONSource>
          <GeoJSONSource id="journey-markers" data={markers}>
            <Layer
              id="journey-markers-dot"
              type="circle"
              paint={{
                'circle-radius': 8,
                'circle-color': ['match', ['get', 'kind'], 'start', colors.success, colors.primary],
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 3,
              }}
            />
          </GeoJSONSource>
        </Map>

        <View style={styles.controls} pointerEvents="box-none">
          {live && !following ? (
            <PressableScale
              onPress={() => setFollowing(true)}
              accessibilityRole="button"
              accessibilityLabel={t('ui.mapRecenter')}
              style={[styles.control, { backgroundColor: colors.card }]}
            >
              <LocateFixed size={20} color={colors.primary} />
            </PressableScale>
          ) : null}
          {bounds ? (
            <PressableScale
              onPress={() => {
                setFollowing(false);
                fit();
              }}
              accessibilityRole="button"
              accessibilityLabel={t('ui.mapFitRoute')}
              style={[styles.control, { backgroundColor: colors.card }]}
            >
              <Maximize2 size={20} color={colors.primary} />
            </PressableScale>
          ) : null}
        </View>

        <View style={[styles.attribution, { backgroundColor: colors.card }]} pointerEvents="none">
          <AppText variant="caption" color="textSecondary">
            {MAP_PROVIDER.attribution}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  frame: { borderRadius: radius.xl, overflow: 'hidden' },
  fill: { flex: 1 },
  controls: { position: 'absolute', right: spacing.sm, top: spacing.sm, gap: spacing.sm },
  control: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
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
