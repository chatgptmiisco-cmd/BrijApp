import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { LocateFixed, Route, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { CameraRef, MapRef } from '@maplibre/maplibre-react-native';
import { fontSizes, radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PressableScale } from '@/components/PressableScale';
import { BRAJ_FALLBACK_CENTER, BRAJ_FALLBACK_ZOOM, MAP_PROVIDER } from '@/core/maps/map-config';
import { getMapLibre, identifyAppToTileProvider } from '@/core/maps/maplibre';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { atlasApi } from './atlas-client';
import { atlasBaseUrl } from './atlas-data';
import { useAtlasMeta, useDebounced, useMapFeatures, usePagedPlaces } from './atlas-hooks';
import { GROUP_COLORS, GROUP_ICONS } from './map-icons';
import { PlaceDetailLoader } from './PlaceDetail';
import { categoryLabel, displayName, groupLabel, matchGroups } from './search';
import { str } from './strings';
import type { AtlasItem, AtlasPlace, AtlasRoute } from './types';

const NEARBY_RADIUS_M = 5000;
const MAP_HEIGHT = 340;
const PAGE = 10;
const START_BOX = { bbox: [BRAJ_FALLBACK_CENTER[0] - 0.9, BRAJ_FALLBACK_CENTER[1] - 0.6, BRAJ_FALLBACK_CENTER[0] + 0.9, BRAJ_FALLBACK_CENTER[1] + 0.6] as const, zoom: BRAJ_FALLBACK_ZOOM };

function fmtDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[styles.chip, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.separator }]}
    >
      <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>{label}</AppText>
    </PressableScale>
  );
}

/**
 * Braj Atlas. Nothing is held in the app up front: the directory counts come from one small
 * request, lists load one page at a time as you scroll, a place is fetched when opened, and the map asks for the clustered
 * markers of the visible area only. Places without a trustworthy coordinate are listed and searchable but never drawn.
 */
export function AtlasScreen() {
  const { colors, isDark, language } = useTheme();
  const params = useLocalSearchParams<{ id?: string; group?: string; q?: string }>();
  useEffect(() => {
    identifyAppToTileProvider(MAP_PROVIDER.userAgent, 'openfreemap\.org');
  }, []);
  const ML = getMapLibre();
  const { meta, status: metaStatus, failure: metaFailure, retry: retryMeta } = useAtlasMeta();

  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [group, setGroup] = useState<string | null>(typeof params.group === 'string' ? params.group : null);
  const [state, setState] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [browseAll, setBrowseAll] = useState(false);
  const [mode, setMode] = useState<'list' | 'map'>('list');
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
  const list = usePagedPlaces(filter, PAGE, mode === 'list' && active);
  const nearQuery = useMemo(() => ({ near: centre ? { ...centre, radius: NEARBY_RADIUS_M } : null }), [centre]);
  const nearList = usePagedPlaces(nearQuery, PAGE, mode === 'map' && centre !== null);
  const debouncedBox = useDebounced(box, 350);
  const mapQuery = useMemo(() => ({ q: filter.q, group, state, district }), [filter.q, group, state, district]);
  const map = useMapFeatures(mode === 'map' ? debouncedBox : null, mapQuery);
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
    setSelected(null);
    setMode('map');
    setTimeout(() => {
      if (p.lat !== null && p.lon !== null) camera.current?.flyTo({ center: [p.lon, p.lat], zoom: 15, duration: 600 });
    }, 350);
  }, []);

  const searchHere = useCallback(async () => {
    try {
      const c = await mapRef.current?.getCenter();
      if (c) setCentre({ lon: c[0], lat: c[1] });
    } catch {
      setLocMsg('Could not read the map centre.');
    }
  }, []);

  const useMyLocation = useCallback(async () => {
    setLocMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setLocMsg('Location permission not granted. Use "Search this area" instead.');
      if (!(await Location.hasServicesEnabledAsync())) return setLocMsg('Device location is off. Use "Search this area" instead.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCentre({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      camera.current?.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 13, duration: 600 });
    } catch {
      setLocMsg('Could not get a location fix. Use "Search this area" instead.');
    }
  }, []);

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

  if (!atlasBaseUrl()) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={str('title', language)} />
        <AppText color="textSecondary">{str('notConfigured', language)}</AppText>
      </AppScreen>
    );
  }

  const grpColor = ['match', ['get', 'grp'], ...Object.entries(GROUP_COLORS).flat(), colors.textSecondary] as never;
  const stateRow = meta?.regions.find((r) => r.state === state);
  const clear = () => { setGroup(null); setState(null); setDistrict(null); setBrowseAll(false); setQuery(''); };

  const header = (
    <View style={styles.pad}>
      <AppHeader title={str('title', language)} />
      <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.separator }]}>
        <Search size={18} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={str('searchPh', language)}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { color: colors.text, fontFamily: fontFamilyFor(language, 'regular') }]}
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel={str('searchPh', language)}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search" hitSlop={10}>
            <X size={18} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {meta ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip on={group === null && !browseAll} label={`${str('all', language)} · ${meta.total}`} onPress={() => { setGroup(null); setBrowseAll(true); }} />
            {meta.groups.map((g) => (
              <Chip key={g.id} on={group === g.id} label={`${groupLabel(g, language)} · ${g.total}`} onPress={() => setGroup(group === g.id ? null : g.id)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {meta.regions.map((r) => (
              <Chip key={r.state} on={state === r.state} label={`${r.state} · ${r.total}`} onPress={() => { setState(state === r.state ? null : r.state); setDistrict(null); }} />
            ))}
          </ScrollView>
          {stateRow ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {stateRow.districts.map((d) => (
                <Chip key={d.name} on={district === d.name} label={`${d.name} · ${d.total}`} onPress={() => setDistrict(district === d.name ? null : d.name)} />
              ))}
            </ScrollView>
          ) : null}
        </>
      ) : metaStatus === 'error' ? (
        <View style={styles.pad}>
          <AppText variant="small" color="error">{str('loadFailed', language)} ({metaFailure?.message})</AppText>
          <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={retryMeta}>{str('retry', language)}</AppText>
        </View>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}

      <View style={styles.modeRow}>
        <Chip on={mode === 'list'} label={str('list', language)} onPress={() => setMode('list')} />
        <Chip on={mode === 'map'} label={str('map', language)} onPress={() => setMode('map')} />
        <AppText variant="caption" color="textSecondary" style={styles.modeNote}>
          {mode === 'list' && active ? `${list.total} ${str('places', language)}` : meta ? `${meta.total} ${str('places', language)} · ${meta.mapped} ${str('onMap', language)}` : ''}
        </AppText>
      </View>
    </View>
  );

  const mapView = (
    <View>
      <View style={[styles.mapFrame, { height: MAP_HEIGHT, backgroundColor: colors.primarySoft }]}>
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
            {/* clustering is done by the server per viewport: cluster features arrive with point_count */}
            <ML.GeoJSONSource id="atlas-places" data={geojson} onPress={onMapPress as never}>
              <ML.Layer
                id="atlas-clusters"
                type="circle"
                filter={['has', 'point_count']}
                paint={{
                  'circle-color': colors.primary,
                  'circle-opacity': 0.9,
                  'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 25, 200, 30],
                  'circle-stroke-color': '#FFFFFF',
                  'circle-stroke-width': 2,
                }}
              />
              <ML.Layer
                id="atlas-cluster-count"
                type="symbol"
                filter={['has', 'point_count']}
                layout={{ 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true }}
                paint={{ 'text-color': colors.onPrimary }}
              />
              {/* circle fallback under each icon: a marker is always visible even if an icon fails to load */}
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
          <PressableScale onPress={searchHere} style={[styles.mapBtn, { backgroundColor: colors.card }]} accessibilityRole="button" accessibilityLabel={str('searchArea', language)}>
            <AppText variant="small" weight="semibold" color="primary">{str('searchArea', language)}</AppText>
          </PressableScale>
          <PressableScale onPress={useMyLocation} style={[styles.mapBtnIcon, { backgroundColor: colors.card }]} accessibilityRole="button" accessibilityLabel={str('myLocation', language)}>
            <LocateFixed size={18} color={colors.primary} />
          </PressableScale>
          {meta?.hasRoutes ? (
            <PressableScale onPress={toggleRoutes} style={[styles.mapBtnIcon, { backgroundColor: showRoutes ? colors.primary : colors.card }]} accessibilityRole="button" accessibilityState={{ selected: showRoutes }} accessibilityLabel={str('parikrama', language)}>
              <Route size={18} color={showRoutes ? colors.onPrimary : colors.primary} />
            </PressableScale>
          ) : null}
        </View>
      </View>
      <View style={styles.pad}>
        <AppText variant="subtitle" weight="semibold" style={styles.listTitle}>
          {centre ? `${str('nearby', language)} · ${NEARBY_RADIUS_M / 1000} km (${nearList.total})` : str('nearby', language)}
        </AppText>
        {map.failure ? <AppText variant="small" color="error">{str('loadFailed', language)}</AppText> : null}
        {locMsg ? <AppText variant="small" color="error">{locMsg}</AppText> : null}
        {!centre ? <AppText variant="small" color="textSecondary">{str('searchArea', language)} / {str('myLocation', language)}</AppText> : null}
      </View>
    </View>
  );

  const row = (p: AtlasItem) => {
    const g = meta?.groups.find((x) => x.id === p.g);
    return (
      <PressableScale onPress={() => open(p)} style={[styles.row, { backgroundColor: colors.card, borderColor: colors.separator }]} accessibilityRole="button" accessibilityLabel={displayName(p, language)}>
        <View style={[styles.badge, { backgroundColor: GROUP_COLORS[p.g] ?? colors.primary }]} />
        <View style={styles.rowText}>
          <AppText weight="semibold" numberOfLines={1}>{displayName(p, language)}</AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {groupLabel(g, language) || categoryLabel(p.g)}
            {p.set ? ` · ${p.set}` : p.di ? ` · ${p.di}` : ''}
            {p.st ? `, ${p.st}` : ''}
          </AppText>
        </View>
        {p.d !== undefined ? <AppText variant="small" color="primary" weight="semibold">{fmtDistance(p.d)}</AppText> : p.lat === null ? <AppText variant="caption" color="textSecondary">{str('notMapped', language)}</AppText> : null}
      </PressableScale>
    );
  };

  const directory = (
    <View style={styles.pad}>
      <AppText variant="subtitle" weight="semibold" style={styles.listTitle}>{str('browse', language)}</AppText>
      <View style={styles.tiles}>
        {(meta?.groups ?? []).filter((g) => g.dest).map((g) => (
          <PressableScale key={g.id} onPress={() => setGroup(g.id)} style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.separator }]} accessibilityRole="button" accessibilityLabel={`${groupLabel(g, language)}, ${g.total}`}>
            <View style={[styles.tileDot, { backgroundColor: GROUP_COLORS[g.id] ?? colors.primary }]} />
            <AppText weight="semibold" numberOfLines={2}>{groupLabel(g, language)}</AppText>
            <AppText variant="small" color="textSecondary">{g.total} · {g.mapped} {str('onMap', language)}</AppText>
          </PressableScale>
        ))}
      </View>
      {meta ? <AppText variant="caption" color="textSecondary" style={styles.listTitle}>{meta.note}</AppText> : null}
    </View>
  );

  const footer = (l: { loadingMore: boolean; hasMore: boolean; failure: unknown; retry: () => void }) => (
    <View style={styles.footer}>
      {l.loadingMore ? <ActivityIndicator color={colors.primary} /> : null}
      {l.failure ? (
        <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={l.retry}>{str('loadFailed', language)} {str('retry', language)}</AppText>
      ) : null}
    </View>
  );

  return (
    <AppScreen scroll={false} edges={['top', 'bottom']} padded={false}>
      {mode === 'map' ? (
        <FlatList
          ListHeaderComponent={<>{header}{mapView}</>}
          data={nearList.items}
          keyExtractor={(x) => x.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={10}
          windowSize={7}
          removeClippedSubviews
          onEndReachedThreshold={0.6}
          onEndReached={nearList.loadMore}
          ListFooterComponent={footer(nearList)}
          renderItem={({ item }) => row(item)}
        />
      ) : (
        <FlatList
          ListHeaderComponent={
            <>
              {header}
              {jumpGroups.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, styles.pad]}>
                  {jumpGroups.map((g) => <Chip key={g.id} on={false} label={`${groupLabel(g, language)} →`} onPress={() => { setGroup(g.id); setQuery(''); }} />)}
                </ScrollView>
              ) : null}
              {active ? (
                <View style={[styles.pad, styles.titleRow]}>
                  <AppText variant="subtitle" weight="semibold" style={styles.listTitle}>{str('results', language)} ({list.total})</AppText>
                  <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={clear}>{str('all', language)} ✕</AppText>
                </View>
              ) : directory}
              {active && list.status === 'loading' ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
              {active && list.status === 'error' ? (
                <View style={styles.pad}>
                  <AppText variant="small" color="error">{str('loadFailed', language)}</AppText>
                  <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={list.retry}>{str('retry', language)}</AppText>
                </View>
              ) : null}
            </>
          }
          data={active ? list.items : []}
          keyExtractor={(x) => x.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews
          onEndReachedThreshold={0.6}
          onEndReached={list.loadMore}
          ListFooterComponent={active ? footer(list) : undefined}
          ListEmptyComponent={active && list.status === 'ok' ? <AppText color="textSecondary" variant="small" style={styles.pad}>{str('noMatch', language)}</AppText> : undefined}
          renderItem={({ item }) => row(item)}
        />
      )}

      <BottomSheet visible={selected !== null} onClose={() => setSelected(null)} title={selected?.name || undefined}>
        {selected && meta ? <PlaceDetailLoader key={selected.id} id={selected.id} groups={meta.groups} onOpenPlace={open} onShowOnMap={showOnMap} /> : selected ? <ActivityIndicator color={colors.primary} /> : null}
      </BottomSheet>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.md, minHeight: 48 },
  input: { flex: 1, fontSize: fontSizes.body, paddingVertical: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 40, justifyContent: 'center' },
  modeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  modeNote: { flex: 1, textAlign: 'right' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mapFrame: { marginTop: spacing.sm, overflow: 'hidden' },
  fill: { flex: 1 },
  mapFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  mapSpinner: { position: 'absolute', left: spacing.md, top: spacing.md },
  attribution: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  mapButtons: { position: 'absolute', right: spacing.sm, top: spacing.sm, flexDirection: 'row', gap: spacing.sm },
  mapBtn: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 40, justifyContent: 'center' },
  mapBtnIcon: { borderRadius: radius.pill, padding: spacing.sm, minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  listTitle: { marginTop: spacing.md },
  listContent: { paddingBottom: spacing.xxl, gap: spacing.sm },
  spinner: { marginVertical: spacing.lg },
  footer: { paddingVertical: spacing.lg, alignItems: 'center', minHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, marginHorizontal: spacing.lg, minHeight: 56 },
  badge: { width: 12, height: 40, borderRadius: 6 },
  rowText: { flex: 1, gap: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { width: '48%', borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs, minHeight: 92 },
  tileDot: { width: 14, height: 14, borderRadius: 7 },
});
