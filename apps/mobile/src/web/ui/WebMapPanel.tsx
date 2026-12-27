import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { AppText } from '@/components/AppText';
import { BRAJ_FALLBACK_CENTER, MAP_PROVIDER } from '@/core/maps/map-config';
import { getMapLibre, identifyAppToTileProvider } from '@/core/maps/maplibre';
import { useTheme } from '@/theme/ThemeProvider';

export interface MapPoint {
  readonly id: string;
  readonly lon: number;
  readonly lat: number;
  /** Drawn larger and in the primary colour (the selected or current place). */
  readonly active?: boolean;
}

/**
 * A small map workspace for browser screens: one circle per point (the same shared map layer code the phone uses, drawn by
 * maplibre-gl on the web), fitted to the points, with a press callback and the licence line always visible. When the map
 * cannot load (blocked, offline, no WebGL) it says so in a quiet panel instead of leaving a blank box; the screen's own
 * list stays usable beside it.
 */
export function WebMapPanel({
  points,
  height,
  onSelect,
  label,
  unavailable,
  single = 13,
}: {
  points: readonly MapPoint[];
  height: number;
  onSelect?: (id: string) => void;
  /** Spoken name of the map region. */
  label: string;
  /** Sentence shown in place of the map when it cannot be drawn. */
  unavailable: string;
  /** Zoom used when there is exactly one point. */
  single?: number;
}) {
  const { colors, isDark } = useTheme();
  const ML = getMapLibre();
  const [failed, setFailed] = useState(false);
  const camera = useRef<CameraRef>(null);

  useEffect(() => {
    identifyAppToTileProvider(MAP_PROVIDER.userAgent, 'openfreemap\\.org');
  }, []);

  const data = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: points.map((p) => ({
        type: 'Feature',
        properties: { id: p.id, active: p.active === true },
        geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      })),
    }),
    [points],
  );

  // The camera handle exists a moment after the map reports ready, so the first fit waits one tick.
  const fitKey = points.map((p) => `${p.id}:${p.lon}:${p.lat}`).join('|');
  useEffect(() => {
    if (!ML || failed || points.length === 0) return undefined;
    const id = setTimeout(() => {
      if (points.length === 1) {
        const only = points[0]!;
        camera.current?.easeTo({ center: [only.lon, only.lat], zoom: single, duration: 0 });
        return;
      }
      const lons = points.map((p) => p.lon);
      const lats = points.map((p) => p.lat);
      camera.current?.fitBounds([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], { padding: { top: 40, right: 40, bottom: 40, left: 40 }, duration: 0 });
    }, 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ML, failed, fitKey, single]);

  if (!ML || failed) {
    return (
      <View style={[styles.frame, styles.fallback, { height, backgroundColor: colors.primarySoft, borderColor: colors.separator }]} accessibilityRole="summary">
        <AppText variant="small" color="textSecondary" align="center">
          {unavailable}
        </AppText>
      </View>
    );
  }
  const { Map, Camera, GeoJSONSource, Layer } = ML;
  return (
    <View style={[styles.frame, { height, backgroundColor: colors.primarySoft, borderColor: colors.separator }]} accessibilityLabel={label} {...({ role: 'region' } as object)}>
      <Map
        style={styles.fill}
        mapStyle={isDark ? MAP_PROVIDER.styles.dark : MAP_PROVIDER.styles.light}
        attribution={false}
        logo={false}
        compass={false}
        touchPitch={false}
        touchRotate={false}
        onDidFailLoadingMap={() => setFailed(true)}
      >
        <Camera
          ref={camera}
          minZoom={MAP_PROVIDER.minZoom}
          maxZoom={MAP_PROVIDER.maxZoom}
          initialViewState={{ center: [BRAJ_FALLBACK_CENTER[0], BRAJ_FALLBACK_CENTER[1]], zoom: 8 }}
        />
        <GeoJSONSource
          id="web-map-points"
          data={data}
          onPress={
            ((e: { nativeEvent: { features?: { properties?: { id?: string } }[] } }) => {
              const id = e.nativeEvent.features?.[0]?.properties?.id;
              if (id && onSelect) onSelect(id);
            }) as never
          }
        >
          <Layer
            id="web-map-points-dot"
            type="circle"
            paint={{
              'circle-radius': ['case', ['get', 'active'], 11, 7],
              'circle-color': ['case', ['get', 'active'], colors.primary, colors.accent],
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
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
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  fill: { flex: 1 },
  fallback: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  attribution: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, opacity: 0.92 },
});
