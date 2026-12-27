/**
 * Browser implementation of the small part of `@maplibre/maplibre-react-native` that the app uses (Metro aliases that package to
 * this file on web only; see metro.config.js). Same component names and props, drawn by maplibre-gl, so JourneyMap, LocationMap,
 * PlacesLayer and the Atlas map are shared code with no web branches. Only what the app calls is implemented:
 * Map, Camera (easeTo / flyTo / fitBounds), GeoJSONSource, Layer, Images, TransformRequestManager.
 */
import 'maplibre-gl/dist/maplibre-gl.css';
import type * as maplibregl from 'maplibre-gl';
import { BRAJ_FALLBACK_CENTER, BRAJ_FALLBACK_ZOOM } from '@/core/maps/map-config';
import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Image, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { i18n } from '@/i18n';

type GlMap = maplibregl.Map;
// The worker script is copied to the site root by scripts/prepare-web.mjs (Metro cannot bundle it as a module).
/** maplibre-gl is about 1 MB: it is fetched as its own chunk the first time a map is shown, not with the app. */
let libPromise: Promise<typeof import('maplibre-gl')> | null = null;
function loadLib() {
  libPromise ??= import('maplibre-gl').then((lib) => {
    // The worker sits next to the app's other public files, below the base path when the app is served from a sub-path (e.g. /app).
    const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
    lib.setWorkerUrl(new URL(`${base}/maplibre-gl-worker.mjs`, window.location.origin).href);
    return lib;
  });
  return libPromise;
}
const MapContext = createContext<GlMap | null>(null);
const SourceContext = createContext<string | null>(null);

interface CameraHandle {
  easeTo(o: { center?: [number, number]; zoom?: number; duration?: number }): void;
  flyTo(o: { center?: [number, number]; zoom?: number; duration?: number }): void;
  fitBounds(b: [number, number, number, number], o?: { padding?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>; duration?: number }): void;
}
interface MapHandle {
  getCenter(): Promise<[number, number]>;
}
const CameraContext = createContext<{ current: CameraHandle | null }>({ current: null });

export interface MapProps {
  style?: StyleProp<ViewStyle>;
  mapStyle: string;
  onDidFailLoadingMap?: () => void;
  onRegionDidChange?: (e: { nativeEvent: { bounds: [number, number, number, number]; zoom: number; center: [number, number]; userInteraction: boolean } }) => void;
  children?: ReactNode;
  // Native-only chrome flags the app passes (the web map hides the same controls by default).
  attribution?: boolean;
  logo?: boolean;
  compass?: boolean;
  touchPitch?: boolean;
  touchRotate?: boolean;
}

export const Map = forwardRef<MapHandle, MapProps>(function Map(props, ref) {
  const { style, mapStyle, onDidFailLoadingMap, onRegionDidChange, children, touchPitch, touchRotate } = props;
  const host = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<GlMap | null>(null);
  const [ready, setReady] = useState(false);
  const camera = useRef<CameraHandle | null>(null);
  const callbacks = useRef({ onDidFailLoadingMap, onRegionDidChange });
  useEffect(() => {
    callbacks.current = { onDidFailLoadingMap, onRegionDidChange };
  });

  // The imperative camera handle for this map (Camera's ref delegates to it).
  useEffect(() => {
    if (!map) return undefined;
    const handle: CameraHandle = {
      easeTo: (o) => map.easeTo({ center: o.center, zoom: o.zoom, duration: o.duration ?? 0 }),
      flyTo: (o) => map.flyTo({ center: o.center, zoom: o.zoom, duration: o.duration ?? 0 }),
      fitBounds: (b, o) =>
        map.fitBounds([[b[0], b[1]], [b[2], b[3]]] as maplibregl.LngLatBoundsLike, { padding: { top: o?.padding?.top ?? 0, right: o?.padding?.right ?? 0, bottom: o?.padding?.bottom ?? 0, left: o?.padding?.left ?? 0 }, duration: o?.duration ?? 0, maxZoom: 17 }),
    };
    camera.current = handle;
    return () => {
      if (camera.current === handle) camera.current = null;
    };
  }, [map]);

  useImperativeHandle(ref, () => ({ getCenter: async () => { const c = map?.getCenter(); return c ? [c.lng, c.lat] : [0, 0]; } }), [map]);

  useEffect(() => {
    if (!host.current) return undefined;
    let cancelled = false;
    let current: GlMap | null = null;
    void loadLib().then((lib) => {
      if (cancelled || !host.current) return;
      const m = new lib.Map({
        container: host.current,
        style: mapStyle,
        center: [BRAJ_FALLBACK_CENTER[0], BRAJ_FALLBACK_CENTER[1]],
        zoom: BRAJ_FALLBACK_ZOOM,
        attributionControl: false,
        pitchWithRotate: false,
        dragRotate: touchRotate ?? false,
      });
      if (!(touchPitch ?? false)) m.touchPitch.disable();
      if (!(touchRotate ?? false)) m.touchZoomRotate.disableRotation();
      let interaction = false;
      const mark = () => { interaction = true; };
      m.on('mousedown', mark);
      m.on('touchstart', mark);
      m.on('wheel', mark);
      m.on('load', () => { setMap(m); setReady(true); });
      m.on('error', (e: { error?: unknown; sourceId?: string; tile?: unknown }) => {
        // A missing tile, glyph or sprite must not blank the map; only the style itself (or WebGL) failing is a failure.
        if (e.sourceId || e.tile) return;
        console.warn('[map]', e.error);
        callbacks.current.onDidFailLoadingMap?.();
      });
      m.on('moveend', () => {
        const b = m.getBounds();
        const c = m.getCenter();
        callbacks.current.onRegionDidChange?.({
          nativeEvent: { bounds: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: m.getZoom(), center: [c.lng, c.lat], userInteraction: interaction },
        });
        interaction = false;
      });
      current = m;
    });
    return () => {
      cancelled = true;
      setReady(false);
      setMap(null);
      current?.remove();
    };
    // Re-created when the style changes (switching theme) because a new style drops every source and layer.
  }, [mapStyle, touchPitch, touchRotate]);

  const flat = StyleSheet.flatten(style) as Record<string, unknown> | undefined;
  const css: Record<string, unknown> = { position: 'relative', width: '100%', height: '100%' };
  if (flat?.position === 'absolute') Object.assign(css, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 });
  return (
    <div ref={host} style={css as never}>
      <MapContext.Provider value={map}>
        <CameraContext.Provider value={camera}>
          {ready ? children : null}
        </CameraContext.Provider>
      </MapContext.Provider>
      {ready ? null : <MapLoading />}
    </div>
  );
});

/** Shown until the style has loaded: a quiet shimmer and a line of text, with a gentler note when it is slow (offline, blocked tiles). */
function MapLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(id);
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      data-mb="shimmer"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, textAlign: 'center', padding: 24, fontFamily: 'inherit', fontSize: 14, color: 'inherit', background: 'linear-gradient(110deg, rgba(128,120,112,0.14) 30%, rgba(128,120,112,0.26) 50%, rgba(128,120,112,0.14) 70%)', backgroundSize: '200% 100%', pointerEvents: 'none' }}
    >
      <strong style={{ fontWeight: 600 }}>{i18n.t('web.mapLoading')}</strong>
      {slow ? <span>{i18n.t('web.mapSlow')}</span> : null}
    </div>
  );
}

export interface CameraProps {
  minZoom?: number;
  maxZoom?: number;
  initialViewState?: { center: [number, number]; zoom: number };
}

/** Declares the start view and zoom limits; imperative moves go through the ref. */
export const Camera = forwardRef<CameraHandle, CameraProps>(function Camera({ minZoom, maxZoom }, ref) {
  const cameraRef = useContext(CameraContext);
  const map = useContext(MapContext);
  useEffect(() => {
    if (!map) return;
    if (minZoom !== undefined) map.setMinZoom(minZoom);
    if (maxZoom !== undefined) map.setMaxZoom(maxZoom);
  }, [map, minZoom, maxZoom]);
  useImperativeHandle(
    ref,
    () => ({
      easeTo: (o) => cameraRef.current?.easeTo(o),
      flyTo: (o) => cameraRef.current?.flyTo(o),
      fitBounds: (b, o) => cameraRef.current?.fitBounds(b, o),
    }),
    [cameraRef],
  );
  return null;
});

export interface GeoJSONSourceProps {
  id: string;
  data: GeoJSON.GeoJSON;
  onPress?: (e: { nativeEvent: { features?: GeoJSON.Feature[] } }) => void;
  children?: ReactNode;
}

export function GeoJSONSource({ id, data, onPress, children }: GeoJSONSourceProps) {
  const map = useContext(MapContext);
  const [ready, setReady] = useState(false);
  const layerIds = useRef<Set<string>>(new Set());
  const press = useRef(onPress);
  useEffect(() => {
    press.current = onPress;
  });

  useEffect(() => {
    if (!map) return undefined;
    const ids = layerIds.current;
    map.addSource(id, { type: 'geojson', data, cluster: false });
    // Synchronising with an external system (the map): children may add layers only once the source exists.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
    const click = (e: maplibregl.MapMouseEvent) => {
      if (!press.current || ids.size === 0) return;
      const features = map.queryRenderedFeatures(e.point, { layers: [...ids].filter((l) => map.getLayer(l)) });
      if (features.length > 0) press.current({ nativeEvent: { features: features as unknown as GeoJSON.Feature[] } });
    };
    map.on('click', click);
    return () => {
      map.off('click', click);
      setReady(false);
      try {
        for (const l of ids) if (map.getLayer(l)) map.removeLayer(l);
        if (map.getSource(id)) map.removeSource(id);
      } catch {
        // the map was already removed
      }
    };
    // `data` is pushed by the effect below; the source is created once per map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, id]);

  useEffect(() => {
    if (!map || !ready) return;
    (map.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(data);
  }, [map, id, data, ready]);

  return <SourceContext.Provider value={id}>{ready ? <LayerRegistry ids={layerIds}>{children}</LayerRegistry> : null}</SourceContext.Provider>;
}

const RegistryContext = createContext<{ current: Set<string> } | null>(null);
function LayerRegistry({ ids, children }: { ids: { current: Set<string> }; children: ReactNode }) {
  return <RegistryContext.Provider value={ids}>{children}</RegistryContext.Provider>;
}

export interface LayerProps {
  id: string;
  type: 'circle' | 'line' | 'symbol' | 'fill';
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
  filter?: unknown;
  minzoom?: number;
  maxzoom?: number;
}

export function Layer({ id, type, paint, layout, filter, minzoom, maxzoom }: LayerProps) {
  const map = useContext(MapContext);
  const source = useContext(SourceContext);
  const registry = useContext(RegistryContext);

  useEffect(() => {
    if (!map || !source) return undefined;
    // Only the properties that were given: maplibre rejects keys that are present but undefined.
    const spec: Record<string, unknown> = { id, type, source };
    if (paint) spec.paint = paint;
    if (layout) spec.layout = layout;
    if (filter) spec.filter = filter;
    if (minzoom !== undefined) spec.minzoom = minzoom;
    if (maxzoom !== undefined) spec.maxzoom = maxzoom;
    map.addLayer(spec as never);
    const ids = registry?.current;
    ids?.add(id);
    return () => {
      ids?.delete(id);
      try {
        if (map.getLayer(id)) map.removeLayer(id);
      } catch {
        // the map was already removed
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, source, id, type]);

  // Colours change with the theme: update paint and layout in place.
  const paintKey = JSON.stringify(paint ?? {});
  const layoutKey = JSON.stringify(layout ?? {});
  useEffect(() => {
    if (!map || !map.getLayer(id)) return;
    for (const [k, v] of Object.entries(paint ?? {})) (map.setPaintProperty as (i: string, k: string, v: unknown) => void)(id, k, v);
    for (const [k, v] of Object.entries(layout ?? {})) (map.setLayoutProperty as (i: string, k: string, v: unknown) => void)(id, k, v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, id, paintKey, layoutKey]);

  return null;
}

export function Images({ images }: { images: Record<string, number | { uri: string }> }) {
  const map = useContext(MapContext);
  useEffect(() => {
    if (!map) return undefined;
    let cancelled = false;
    for (const [name, source] of Object.entries(images)) {
      const uri = Image.resolveAssetSource(source as never)?.uri;
      if (!uri) continue;
      void map.loadImage(uri).then((r) => {
        if (!cancelled && !map.hasImage(name)) map.addImage(name, r.data);
      }).catch(() => undefined);
    }
    return () => { cancelled = true; };
  }, [map, images]);
  return null;
}

/** Tile requests from a browser already carry the page's own identity; nothing to add. */
export const TransformRequestManager = { addHeader: (_h: { name: string; value: string; match: string }): void => undefined };
