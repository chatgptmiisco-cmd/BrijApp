import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft, LocateFixed, MapPinOff, Route, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { CameraRef, MapRef } from '@maplibre/maplibre-react-native';
import { AppText } from '@/components/AppText';
import { BRAJ_FALLBACK_CENTER, BRAJ_FALLBACK_ZOOM, MAP_PROVIDER } from '@/core/maps/map-config';
import { getMapLibre, identifyAppToTileProvider } from '@/core/maps/maplibre';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Panel } from '@/web/ui/Panel';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { useTranslation } from 'react-i18next';
import { atlasApi } from './atlas-client';
import { atlasBaseUrl } from './atlas-data';
import { useAtlasMeta, useDebounced, useMapFeatures, usePagedPlaces } from './atlas-hooks';
import { GROUP_COLORS, GROUP_ICONS } from './map-icons';
import { PlaceDetailLoader } from './PlaceDetail';
import { categoryLabel, displayName, groupLabel, matchGroups } from './search';
import { str } from './strings';
import type { AtlasItem, AtlasMeta, AtlasPlace, AtlasRoute } from './types';

const NEARBY_RADIUS_M = 5000;
const PAGE = 20;
const START_BOX = { bbox: [BRAJ_FALLBACK_CENTER[0] - 0.9, BRAJ_FALLBACK_CENTER[1] - 0.6, BRAJ_FALLBACK_CENTER[0] + 0.9, BRAJ_FALLBACK_CENTER[1] + 0.6] as const, zoom: BRAJ_FALLBACK_ZOOM };

const fmtDistance = (m: number): string => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

/** The directory counts must have the AtlasMeta shape before the screen reads them; anything else is shown as a retryable error. */
function isMeta(m: unknown): m is AtlasMeta {
  const x = m as Partial<AtlasMeta> | null;
  return !!x && typeof x === 'object' && Array.isArray(x.groups) && Array.isArray(x.regions) && typeof x.total === 'number';
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.chip,
        { backgroundColor: on ? colors.primary : hovered ? colors.primarySoft : colors.card, borderColor: on ? colors.primary : colors.separator },
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>
        {label}
      </AppText>
    </WebPressable>
  );
}

/**
 * Braj Atlas on tablet and desktop: filters on top, then a results / place panel beside a large map. It reads the same hooks and
 * the same place detail as the phone screen (nothing about loading, searching or clustering changes); only the arrangement is new.
 */
export function AtlasWebScreen() {
  const { colors, isDark, language } = useTheme();
  const { t } = useTranslation();
  const { isWide } = useBreakpoint();
  const params = useLocalSearchParams<{ id?: string; group?: string; q?: string }>();
  useEffect(() => {
    identifyAppToTileProvider(MAP_PROVIDER.userAgent, 'openfreemap\\.org');
  }, []);
  const ML = getMapLibre();
  const { meta: rawMeta, failure: metaFailure, retry: retryMeta } = useAtlasMeta();
  const meta = isMeta(rawMeta) ? rawMeta : null;
  const metaBad = rawMeta !== null && !meta;

  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [group, setGroup] = useState<string | null>(typeof params.group === 'string' ? params.group : null);
  const [state, setState] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [browseAll, setBrowseAll] = useState(false);
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(() => (typeof params.id === 'string' ? { id: params.id, name: '' } : null));
  const [centre, setCentre] = useState<{ lat: number; lon: number } | null>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const [routes, setRoutes] = useState<readonly AtlasRoute[] | null>(null);
  const [box, setBox] = useState<{ bbox: readonly [number, number, number, number]; zoom: number }>(START_BOX);
  const mapRef = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const zoomRef = useRef(BRAJ_FALLBACK_ZOOM);

  const q = useDebounced(query.trim(), 350);
  const active = q.length >= 2 || group !== null || state !== null || browseAll;
  const filter = useMemo(() => ({ q: q.length >= 2 ? q : '', group, state, district }), [q, group, state, district]);
  const list = usePagedPlaces(filter, PAGE, active && !metaBad);
  const nearQuery = useMemo(() => ({ near: centre ? { ...centre, radius: NEARBY_RADIUS_M } : null }), [centre]);
  const nearList = usePagedPlaces(nearQuery, PAGE, centre !== null && !active);
  const debouncedBox = useDebounced(box, 350);
  const mapQuery = useMemo(() => ({ q: filter.q, group, state, district }), [filter.q, group, state, district]);
  const map = useMapFeatures(metaBad ? null : debouncedBox, mapQuery);
  const jumpGroups = useMemo(() => (meta && q.length >= 3 ? matchGroups(meta.groups, q) : []), [meta, q]);

  const geojson = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: (map.result?.features ?? []).map((f, i) =>
        f.t === 'p'
          ? { type: 'Feature', id: f.id, properties: { id: f.id, grp: f.g, restricted: f.r, lab: f.lab }, geometry: { type: 'Point', coordinates: [f.lon, f.lat] } }
          : { type: 'Feature', id: `c${i}`, properties: { cluster: true, point_count: f.c, point_count_abbreviated: f.c >= 1000 ? `${Math.round(f.c / 100) / 10}k` : String(f.c) }, geometry: { type: 'Point', coordinates: [f.lon, f.lat] } },
      ),
    }),
    [map.result],
  );
  const routesGeo = useMemo<GeoJSON.FeatureCollection>(
    () => ({ type: 'FeatureCollection', features: (routes ?? []).map((r) => ({ type: 'Feature', properties: { code: r.code }, geometry: r.geometry as GeoJSON.Geometry })) }),
    [routes],
  );

  const toggleRoutes = useCallback(() => {
    setShowRoutes((v) => !v);
    if (!routes) atlasApi.routes().then(setRoutes, () => setLocMsg(str('loadFailed', language)));
  }, [routes, language]);
  const open = useCallback((p: AtlasItem) => setSelected({ id: p.id, name: displayName(p, language) }), [language]);
  const showOnMap = useCallback((p: AtlasPlace) => {
    if (p.lat !== null && p.lon !== null) camera.current?.flyTo({ center: [p.lon, p.lat], zoom: 15, duration: 600 });
  }, []);
  const searchHere = useCallback(async () => {
    try {
      const c = await mapRef.current?.getCenter();
      if (c) setCentre({ lon: c[0], lat: c[1] });
    } catch {
      setLocMsg(t('web.atlas.centreFailed'));
    }
  }, [t]);
  const useMyLocation = useCallback(async () => {
    setLocMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setLocMsg(t('web.atlas.locDenied'));
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCentre({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      camera.current?.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 13, duration: 600 });
    } catch {
      setLocMsg(t('web.atlas.locFailed'));
    }
  }, [t]);
  const onMapPress = useCallback((e: { nativeEvent: { features?: GeoJSON.Feature[] } }) => {
    const f = e.nativeEvent.features?.[0];
    if (!f) return;
    const props = (f.properties ?? {}) as Record<string, unknown>;
    const g = f.geometry as GeoJSON.Point;
    if (props.cluster === true) camera.current?.flyTo({ center: [g.coordinates[0]!, g.coordinates[1]!], zoom: Math.min(zoomRef.current + 2, 17), duration: 450 });
    else if (typeof props.id === 'string') setSelected({ id: props.id, name: '' });
  }, []);
  const onRegion = useCallback((e: { nativeEvent: { bounds: [number, number, number, number]; zoom: number } }) => {
    zoomRef.current = e.nativeEvent.zoom;
    setBox({ bbox: e.nativeEvent.bounds, zoom: e.nativeEvent.zoom });
  }, []);

  const head = <WebPageHead kicker={t('web.atlas.kicker')} title={str('title', language)} lead={t('web.atlas.lead')} />;

  if (!atlasBaseUrl()) {
    return (
      <WebPage maxWidth={1240}>
        {head}
        <WebEmpty icon={MapPinOff} title={str('title', language)} body={str('notConfigured', language)} />
      </WebPage>
    );
  }

  const stateRow = meta?.regions.find((r) => r.state === state);
  const clear = () => { setGroup(null); setState(null); setDistrict(null); setBrowseAll(false); setQuery(''); };
  const grpColor = ['match', ['get', 'grp'], ...Object.entries(GROUP_COLORS).flat(), colors.textSecondary] as never;
  const mapHeight = isWide ? 680 : 440;

  const filters = (
    <Panel padding={20} style={styles.filters}>
      <View style={[styles.search, { backgroundColor: colors.background, borderColor: colors.separator }]}>
        <Search size={18} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={str('searchPh', language)}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { color: colors.text, fontFamily: fontFamilyFor(language, 'regular') }, { outlineStyle: 'none' } as never]}
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel={str('searchPh', language)}
        />
        {query ? (
          <WebPressable accessibilityRole="button" accessibilityLabel={t('web.atlas.clearSearch')} onPress={() => setQuery('')}>
            <X size={18} color={colors.textSecondary} />
          </WebPressable>
        ) : null}
      </View>
      {meta ? (
        <>
          <View style={styles.chips}>
            <Chip on={group === null && !browseAll} label={`${str('all', language)} · ${meta.total}`} onPress={() => { setGroup(null); setBrowseAll(true); }} />
            {meta.groups.map((g) => (
              <Chip key={g.id} on={group === g.id} label={`${groupLabel(g, language)} · ${g.total}`} onPress={() => setGroup(group === g.id ? null : g.id)} />
            ))}
          </View>
          {meta.regions.length > 0 ? (
            <View style={styles.chips}>
              {meta.regions.map((r) => (
                <Chip key={r.state} on={state === r.state} label={`${r.state} · ${r.total}`} onPress={() => { setState(state === r.state ? null : r.state); setDistrict(null); }} />
              ))}
            </View>
          ) : null}
          {stateRow ? (
            <View style={styles.chips}>
              {stateRow.districts.map((d) => (
                <Chip key={d.name} on={district === d.name} label={`${d.name} · ${d.total}`} onPress={() => setDistrict(district === d.name ? null : d.name)} />
              ))}
            </View>
          ) : null}
        </>
      ) : metaBad || metaFailure ? (
        <View style={styles.inline}>
          <AppText variant="small" color="error">
            {metaBad ? t('web.atlas.metaBad') : `${str('loadFailed', language)}${metaFailure ? ` (${metaFailure.message})` : ''}`}
          </AppText>
          <WebButton kind="quiet" label={str('retry', language)} onPress={retryMeta} />
        </View>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </Panel>
  );

  const row = (p: AtlasItem) => {
    const g = meta?.groups.find((x) => x.id === p.g);
    return (
      <WebPressable
        key={p.id}
        accessibilityRole="button"
        accessibilityLabel={displayName(p, language)}
        onPress={() => open(p)}
        style={({ hovered, focused }) => [
          styles.row,
          { backgroundColor: hovered || selected?.id === p.id ? colors.primarySoft : colors.background, borderColor: colors.separator },
          focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
        ]}
      >
        <View style={[styles.badge, { backgroundColor: GROUP_COLORS[p.g] ?? colors.primary }]} />
        <View style={styles.rowText}>
          <AppText weight="semibold" numberOfLines={1}>{displayName(p, language)}</AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {groupLabel(g, language) || categoryLabel(p.g)}
            {p.set ? ` · ${p.set}` : p.di ? ` · ${p.di}` : ''}
            {p.st ? `, ${p.st}` : ''}
          </AppText>
        </View>
        {p.d !== undefined ? (
          <AppText variant="small" color="primary" weight="semibold">{fmtDistance(p.d)}</AppText>
        ) : p.lat === null ? (
          <AppText variant="caption" color="textSecondary">{str('notMapped', language)}</AppText>
        ) : null}
      </WebPressable>
    );
  };

  const results = (l: typeof list, title: string, emptyMsg: string | null) => (
    <View style={styles.stack}>
      <View style={styles.titleRow}>
        <AppText variant="subtitle" weight="semibold" style={styles.flex}>{title}</AppText>
        {active ? <WebButton kind="quiet" label={t('web.atlas.clearAll')} onPress={clear} /> : null}
      </View>
      {jumpGroups.length > 0 ? (
        <View style={styles.chips}>
          {jumpGroups.map((g) => <Chip key={g.id} on={false} label={`${groupLabel(g, language)} →`} onPress={() => { setGroup(g.id); setQuery(''); }} />)}
        </View>
      ) : null}
      {l.status === 'loading' ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
      {l.status === 'error' ? (
        <View style={styles.inline}>
          <AppText variant="small" color="error">{str('loadFailed', language)}</AppText>
          <WebButton kind="quiet" label={str('retry', language)} onPress={l.retry} />
        </View>
      ) : null}
      {l.status === 'ok' && l.items.length === 0 && emptyMsg ? <AppText color="textSecondary" variant="small">{emptyMsg}</AppText> : null}
      {l.items.map(row)}
      {l.loadingMore ? <ActivityIndicator color={colors.primary} /> : null}
      {l.failure && l.items.length > 0 ? <WebButton kind="quiet" label={`${str('loadFailed', language)} ${str('retry', language)}`} onPress={l.retry} /> : null}
      {l.hasMore && !l.loadingMore ? <WebButton kind="quiet" label={t('web.atlas.loadMore')} onPress={l.loadMore} /> : null}
    </View>
  );

  const directory = (
    <View style={styles.stack}>
      <AppText variant="subtitle" weight="semibold">{str('browse', language)}</AppText>
      <View style={styles.tiles}>
        {(meta?.groups ?? []).filter((g) => g.dest).map((g) => (
          <WebPressable
            key={g.id}
            accessibilityRole="button"
            accessibilityLabel={`${groupLabel(g, language)}, ${g.total}`}
            onPress={() => setGroup(g.id)}
            style={({ hovered, focused }) => [
              styles.tile,
              { backgroundColor: hovered ? colors.primarySoft : colors.background, borderColor: colors.separator },
              focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
            ]}
          >
            <View style={[styles.tileDot, { backgroundColor: GROUP_COLORS[g.id] ?? colors.primary }]} />
            <AppText weight="semibold" numberOfLines={2}>{groupLabel(g, language)}</AppText>
            <AppText variant="small" color="textSecondary">{g.total} · {g.mapped} {str('onMap', language)}</AppText>
          </WebPressable>
        ))}
      </View>
      {meta ? <AppText variant="caption" color="textSecondary">{meta.note}</AppText> : null}
    </View>
  );

  const nearTitle = `${str('nearby', language)} · ${NEARBY_RADIUS_M / 1000} km (${nearList.total})`;
  const panelBody = selected ? (
    <View style={styles.stack}>
      <View style={styles.titleRow}>
        <WebButton kind="quiet" icon={ArrowLeft} label={t('web.atlas.backToList')} onPress={() => setSelected(null)} />
      </View>
      {selected.name ? <AppText display variant="title" color="heading">{selected.name}</AppText> : null}
      {meta ? <PlaceDetailLoader key={selected.id} id={selected.id} groups={meta.groups} onOpenPlace={open} onShowOnMap={showOnMap} /> : <ActivityIndicator color={colors.primary} />}
    </View>
  ) : active ? (
    results(list, `${str('results', language)} (${list.total})`, str('noMatch', language))
  ) : centre ? (
    results(nearList, nearTitle, str('noMatch', language))
  ) : (
    directory
  );

  const sidePanel = (
    <Panel padding={20} style={[styles.side, isWide && { width: 440, height: mapHeight }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sideScroll} nestedScrollEnabled>
        {panelBody}
      </ScrollView>
    </Panel>
  );

  const mapPanel = (
    <View style={[styles.mapWrap, { height: mapHeight, backgroundColor: colors.primarySoft, borderColor: colors.separator }]} accessibilityLabel={t('web.atlas.mapLabel')} {...({ role: 'region' } as object)}>
      {ML && !mapFailed ? (
        <ML.Map
          ref={mapRef}
          style={styles.fill}
          mapStyle={isDark ? MAP_PROVIDER.styles.dark : MAP_PROVIDER.styles.light}
          attribution={false}
          logo={false}
          compass={false}
          touchPitch={false}
          touchRotate={false}
          onDidFailLoadingMap={() => setMapFailed(true)}
          onRegionDidChange={onRegion as never}
        >
          <ML.Camera
            ref={camera}
            minZoom={MAP_PROVIDER.minZoom}
            maxZoom={MAP_PROVIDER.maxZoom}
            initialViewState={{ center: [BRAJ_FALLBACK_CENTER[0], BRAJ_FALLBACK_CENTER[1]], zoom: BRAJ_FALLBACK_ZOOM }}
          />
          <ML.Images images={GROUP_ICONS as never} />
          {showRoutes && routes ? (
            <ML.GeoJSONSource id="atlas-routes" data={routesGeo}>
              <ML.Layer id="atlas-route-line" type="line" paint={{ 'line-color': colors.primary, 'line-width': 3, 'line-opacity': 0.8 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
            </ML.GeoJSONSource>
          ) : null}
          <ML.GeoJSONSource id="atlas-places" data={geojson} onPress={onMapPress as never}>
            <ML.Layer
              id="atlas-clusters"
              type="circle"
              filter={['has', 'point_count']}
              paint={{ 'circle-color': colors.primary, 'circle-opacity': 0.9, 'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 25, 200, 30], 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 }}
            />
            <ML.Layer
              id="atlas-cluster-count"
              type="symbol"
              filter={['has', 'point_count']}
              layout={{ 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true }}
              paint={{ 'text-color': colors.onPrimary }}
            />
            <ML.Layer
              id="atlas-points"
              type="circle"
              filter={['!', ['has', 'point_count']]}
              paint={{ 'circle-radius': 8, 'circle-color': grpColor, 'circle-stroke-color': ['case', ['get', 'restricted'], '#B45309', '#FFFFFF'], 'circle-stroke-width': 2 }}
            />
            <ML.Layer
              id="atlas-icons"
              type="symbol"
              minzoom={10}
              filter={['!', ['has', 'point_count']]}
              layout={{ 'icon-image': ['get', 'grp'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.4, 15, 0.7], 'icon-allow-overlap': true }}
            />
            <ML.Layer
              id="atlas-place-names"
              type="symbol"
              minzoom={13}
              filter={['all', ['!', ['has', 'point_count']], ['!=', ['get', 'lab'], '']]}
              layout={{ 'text-field': ['get', 'lab'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.4], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 8 }}
              paint={{ 'text-color': colors.text, 'text-halo-color': colors.background, 'text-halo-width': 1.5 }}
            />
          </ML.GeoJSONSource>
        </ML.Map>
      ) : (
        <View style={styles.mapFallback}>
          <AppText color="textSecondary" align="center">{mapFailed ? str('mapFailed', language) : str('noMapModule', language)}</AppText>
        </View>
      )}
      {map.loading ? <ActivityIndicator style={styles.mapSpinner} color={colors.primary} /> : null}
      <View style={[styles.attribution, { backgroundColor: colors.card }]} pointerEvents="none">
        <AppText variant="caption" color="textSecondary">{MAP_PROVIDER.attribution}</AppText>
      </View>
      <View style={styles.mapButtons}>
        <WebButton kind="quiet" label={str('searchArea', language)} onPress={searchHere} />
        <WebPressable accessibilityRole="button" accessibilityLabel={str('myLocation', language)} onPress={useMyLocation} style={[styles.mapBtnIcon, { backgroundColor: colors.card, borderColor: colors.separator }]}>
          <LocateFixed size={18} color={colors.primary} />
        </WebPressable>
        {meta?.hasRoutes ? (
          <WebPressable
            accessibilityRole="button"
            accessibilityState={{ selected: showRoutes }}
            accessibilityLabel={str('parikrama', language)}
            onPress={toggleRoutes}
            style={[styles.mapBtnIcon, { backgroundColor: showRoutes ? colors.primary : colors.card, borderColor: colors.separator }]}
          >
            <Route size={18} color={showRoutes ? colors.onPrimary : colors.primary} />
          </WebPressable>
        ) : null}
      </View>
      {map.failure || locMsg ? (
        <View style={[styles.mapMsg, { backgroundColor: colors.card }]}>
          <AppText variant="small" color="error">{locMsg ?? str('loadFailed', language)}</AppText>
        </View>
      ) : null}
    </View>
  );

  return (
    <WebPage maxWidth={1440} contentStyle={styles.page}>
      {head}
      {filters}
      <View style={isWide ? styles.split : styles.splitStack}>
        {isWide ? sidePanel : null}
        <View style={styles.mapCol}>
          {mapPanel}
          {meta ? (
            <AppText variant="caption" color="textSecondary">
              {active ? `${list.total} ${str('places', language)}` : `${meta.total} ${str('places', language)} · ${meta.mapped} ${str('onMap', language)}`}
            </AppText>
          ) : null}
        </View>
        {isWide ? null : sidePanel}
      </View>
    </WebPage>
  );
}

const styles = StyleSheet.create({
  page: { gap: 24 },
  filters: { gap: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, minHeight: 52 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', cursor: 'pointer' as never },
  inline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  splitStack: { gap: 20 },
  mapCol: { flex: 1, minWidth: 0, gap: 8 },
  mapWrap: { borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  fill: { flex: 1 },
  mapFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  mapSpinner: { position: 'absolute', left: 14, top: 14 },
  attribution: { position: 'absolute', left: 10, bottom: 10, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, opacity: 0.92 },
  mapButtons: { position: 'absolute', right: 12, top: 12, flexDirection: 'row', gap: 8, alignItems: 'center' },
  mapBtnIcon: { borderRadius: 999, borderWidth: 1, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mapMsg: { position: 'absolute', left: 12, top: 12, right: 12, borderRadius: 12, padding: 10 },
  side: { minWidth: 0, flexShrink: 0 },
  sideScroll: { gap: 12 },
  stack: { gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'space-between' },
  flex: { flex: 1, minWidth: 0 },
  spinner: { marginVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12, minHeight: 60 },
  badge: { width: 10, height: 36, borderRadius: 5 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: 170, flexGrow: 1, borderWidth: 1, borderRadius: 16, padding: 14, gap: 4, minHeight: 92 },
  tileDot: { width: 14, height: 14, borderRadius: 7 },
});
