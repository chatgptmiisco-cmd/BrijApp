import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { LocateFixed, Route, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import type { CameraRef, GeoJSONSourceRef, MapRef } from '@maplibre/maplibre-react-native';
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
import { loadAtlas, placeById } from './atlas-data';
import { GROUP_COLORS, GROUP_ICONS } from './map-icons';
import { PlaceDetail } from './PlaceDetail';
import { buildIndex, categoryLabel, displayName, groupCounts, groupLabel, isMapped, matchGroups, nearby, regionCounts, search, type Filter } from './search';
import { str } from './strings';
import { latinLabel } from './text';
import type { AtlasPlace } from './types';

const NEARBY_RADIUS_M = 5000;
const MAP_HEIGHT = 340;
const PAGE = 60;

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
 * Braj Atlas (development and staging builds only; production never loads the bundle). Everything here
 * comes from the database-generated bundle: a directory with real counts per kind and region,
 * English/Hindi/Gujarati search, a MapLibre map with category icons and clustering, nearby places and a
 * detail sheet. Places without a trustworthy coordinate are listed and searchable but never drawn.
 */
export function AtlasScreen() {
  const { colors, isDark, language } = useTheme();
  const params = useLocalSearchParams<{ id?: string; group?: string; q?: string }>();
  const bundle = useMemo(() => loadAtlas(), []);
  useEffect(() => {
    identifyAppToTileProvider(MAP_PROVIDER.userAgent, 'openfreemap\.org');
  }, []);
  const ML = getMapLibre();
  const places = useMemo(() => bundle?.places ?? [], [bundle]);
  const index = useMemo(() => buildIndex(places), [places]);
  const counts = useMemo(() => groupCounts(places), [places]);
  const regions = useMemo(() => (bundle ? regionCounts(places, bundle.groups) : []), [bundle, places]);

  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [group, setGroup] = useState<string | null>(typeof params.group === 'string' ? params.group : null);
  const [state, setState] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [mode, setMode] = useState<'list' | 'map'>('list');
  const [paging, setPaging] = useState({ key: '', n: PAGE });
  const [selected, setSelected] = useState<AtlasPlace | null>(() => (typeof params.id === 'string' ? (placeById(params.id) ?? null) : null));
  const [centre, setCentre] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const mapRef = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const source = useRef<GeoJSONSourceRef>(null);

  const filter: Filter = useMemo(() => ({ group, state, district }), [group, state, district]);
  const q = query.trim();
  const active = q.length >= 2 || group !== null || state !== null;
  const results = useMemo(() => (active ? search(index, q, filter, 5000) : []), [index, q, filter, active]);
  const jumpGroups = useMemo(() => (bundle && q.length >= 3 ? matchGroups(bundle.groups, q) : []), [bundle, q]);
  const mapPlaces = useMemo(() => (active ? results.filter(isMapped) : places.filter(isMapped)), [active, results, places]);
  const near = useMemo(() => (centre ? nearby(mapPlaces, centre.lat, centre.lon, NEARBY_RADIUS_M) : []), [mapPlaces, centre]);
  const pageKey = `${q}|${group}|${state}|${district}`;
  const limit = paging.key === pageKey ? paging.n : PAGE;

  const geojson = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: mapPlaces.map((p) => ({
        type: 'Feature',
        id: p.id,
        properties: { id: p.id, grp: p.g, restricted: p.tier === 'restricted', lab: latinLabel(p.n.en, p.n.raw) },
        geometry: { type: 'Point', coordinates: [p.lon as number, p.lat as number] },
      })),
    }),
    [mapPlaces],
  );
  const routesGeo = useMemo<GeoJSON.FeatureCollection>(
    () => ({ type: 'FeatureCollection', features: (bundle?.routes ?? []).map((r) => ({ type: 'Feature', properties: { code: r.code }, geometry: r.geometry as GeoJSON.Geometry })) }),
    [bundle],
  );

  const fly = useCallback((p: AtlasPlace) => {
    if (p.lat !== null && p.lon !== null) camera.current?.flyTo({ center: [p.lon, p.lat], zoom: 15, duration: 600 });
  }, []);
  const open = useCallback((p: AtlasPlace) => setSelected(p), []);
  const showOnMap = useCallback((p: AtlasPlace) => {
    setSelected(null);
    setMode('map');
    setTimeout(() => fly(p), 350);
  }, [fly]);

  const searchHere = useCallback(async () => {
    try {
      const c = await mapRef.current?.getCenter();
      if (c) setCentre({ lon: c[0], lat: c[1], label: str('map', language).toLowerCase() });
    } catch {
      setLocMsg('Could not read the map centre.');
    }
  }, [language]);

  const useMyLocation = useCallback(async () => {
    setLocMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setLocMsg('Location permission not granted. Use "Search this area" instead.');
      if (!(await Location.hasServicesEnabledAsync())) return setLocMsg('Device location is off. Use "Search this area" instead.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCentre({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: str('myLocation', language).toLowerCase() });
      camera.current?.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 13, duration: 600 });
    } catch {
      setLocMsg('Could not get a location fix. Use "Search this area" instead.');
    }
  }, [language]);

  const onMapPress = useCallback(
    async (e: { nativeEvent: { features?: GeoJSON.Feature[] } }) => {
      const f = e.nativeEvent.features?.[0];
      if (!f) return;
      const props = (f.properties ?? {}) as Record<string, unknown>;
      if (props.cluster === true) {
        const zoom = await source.current?.getClusterExpansionZoom(Number(props.cluster_id)).catch(() => undefined);
        const g = f.geometry as GeoJSON.Point;
        camera.current?.flyTo({ center: [g.coordinates[0]!, g.coordinates[1]!], zoom: (zoom ?? 11) + 0.5, duration: 450 });
      } else {
        const p = placeById(String(props.id));
        if (p) setSelected(p);
      }
    },
    [],
  );

  if (!bundle) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={str('title', language)} />
        <AppText color="textSecondary">{str('noBundle', language)} (tools/braj_atlas/db_app_bundle.py)</AppText>
      </AppScreen>
    );
  }

  const grpColor = ['match', ['get', 'grp'], ...Object.entries(GROUP_COLORS).flat(), colors.textSecondary] as never;
  const stateRow = regions.find((r) => r.state === state);
  const listData = active ? results.slice(0, limit) : [];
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

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip on={group === null} label={`${str('all', language)} · ${places.length}`} onPress={() => setGroup(null)} />
        {bundle.groups.map((g) => (
          <Chip key={g.id} on={group === g.id} label={`${groupLabel(g, language)} · ${counts.get(g.id)?.total ?? 0}`} onPress={() => setGroup(group === g.id ? null : g.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {regions.map((r) => (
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

      <View style={styles.modeRow}>
        <Chip on={mode === 'list'} label={str('list', language)} onPress={() => setMode('list')} />
        <Chip on={mode === 'map'} label={`${str('map', language)} · ${mapPlaces.length}`} onPress={() => setMode('map')} />
        <AppText variant="caption" color="textSecondary" style={styles.modeNote}>
          {(active ? results.length : places.length)} {str('places', language)} · {mapPlaces.length} {str('onMap', language)}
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
          >
            <ML.Camera
              ref={camera}
              minZoom={MAP_PROVIDER.minZoom}
              maxZoom={MAP_PROVIDER.maxZoom}
              initialViewState={{ center: [BRAJ_FALLBACK_CENTER[0], BRAJ_FALLBACK_CENTER[1]], zoom: BRAJ_FALLBACK_ZOOM }}
            />
            <ML.Images images={GROUP_ICONS as never} />
            {showRoutes ? (
              <ML.GeoJSONSource id="atlas-routes" data={routesGeo}>
                <ML.Layer id="atlas-route-line" type="line" paint={{ 'line-color': colors.primary, 'line-width': 3, 'line-opacity': 0.8 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
              </ML.GeoJSONSource>
            ) : null}
            <ML.GeoJSONSource ref={source} id="atlas-places" data={geojson} cluster clusterRadius={46} clusterMaxZoom={12} onPress={onMapPress}>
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
          {bundle.routes.length > 0 ? (
            <PressableScale onPress={() => setShowRoutes((v) => !v)} style={[styles.mapBtnIcon, { backgroundColor: showRoutes ? colors.primary : colors.card }]} accessibilityRole="button" accessibilityState={{ selected: showRoutes }} accessibilityLabel={str('parikrama', language)}>
              <Route size={18} color={showRoutes ? colors.onPrimary : colors.primary} />
            </PressableScale>
          ) : null}
        </View>
      </View>
      <View style={styles.pad}>
        <AppText variant="subtitle" weight="semibold" style={styles.listTitle}>
          {centre ? `${str('nearby', language)} · ${NEARBY_RADIUS_M / 1000} km (${near.length})` : str('nearby', language)}
        </AppText>
        {locMsg ? <AppText variant="small" color="error">{locMsg}</AppText> : null}
        {!centre ? <AppText variant="small" color="textSecondary">{str('searchArea', language)} / {str('myLocation', language)}</AppText> : null}
      </View>
    </View>
  );

  const row = (item: { place: AtlasPlace; meters?: number }) => {
    const p = item.place;
    const g = bundle.groups.find((x) => x.id === p.g);
    return (
      <PressableScale onPress={() => open(p)} style={[styles.row, { backgroundColor: colors.card, borderColor: colors.separator }]} accessibilityRole="button" accessibilityLabel={displayName(p, language)}>
        <View style={[styles.badge, { backgroundColor: GROUP_COLORS[p.g] ?? colors.primary }]} />
        <View style={styles.rowText}>
          <AppText weight="semibold" numberOfLines={1}>{displayName(p, language)}</AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {groupLabel(g, language) || categoryLabel(p.cat)}
            {p.set ? ` · ${p.set}` : p.di ? ` · ${p.di}` : ''}
            {p.st ? `, ${p.st}` : ''}
          </AppText>
        </View>
        {item.meters !== undefined ? <AppText variant="small" color="primary" weight="semibold">{fmtDistance(item.meters)}</AppText> : !isMapped(p) ? <AppText variant="caption" color="textSecondary">{str('notMapped', language)}</AppText> : null}
      </PressableScale>
    );
  };

  const directory = (
    <View style={styles.pad}>
      <AppText variant="subtitle" weight="semibold" style={styles.listTitle}>{str('browse', language)}</AppText>
      <View style={styles.tiles}>
        {bundle.groups.filter((g) => g.dest).map((g) => (
          <PressableScale key={g.id} onPress={() => setGroup(g.id)} style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.separator }]} accessibilityRole="button" accessibilityLabel={`${groupLabel(g, language)}, ${counts.get(g.id)?.total ?? 0}`}>
            <View style={[styles.tileDot, { backgroundColor: GROUP_COLORS[g.id] ?? colors.primary }]} />
            <AppText weight="semibold" numberOfLines={2}>{groupLabel(g, language)}</AppText>
            <AppText variant="small" color="textSecondary">{counts.get(g.id)?.total ?? 0} · {counts.get(g.id)?.mapped ?? 0} {str('onMap', language)}</AppText>
          </PressableScale>
        ))}
      </View>
      <AppText variant="caption" color="textSecondary" style={styles.listTitle}>{bundle.note}</AppText>
    </View>
  );

  return (
    <AppScreen scroll={false} edges={['top', 'bottom']} padded={false}>
      {mode === 'map' ? (
        <FlatList
          ListHeaderComponent={<>{header}{mapView}</>}
          data={near}
          keyExtractor={(x) => x.place.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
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
              {active ? <AppText variant="subtitle" weight="semibold" style={[styles.listTitle, styles.pad]}>{str('results', language)} ({results.length})</AppText> : directory}
            </>
          }
          data={listData.map((place) => ({ place }))}
          keyExtractor={(x) => x.place.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={14}
          maxToRenderPerBatch={14}
          windowSize={7}
          onEndReachedThreshold={0.5}
          onEndReached={() => setPaging({ key: pageKey, n: limit < results.length ? limit + PAGE : limit })}
          ListEmptyComponent={active ? <AppText color="textSecondary" variant="small" style={styles.pad}>{str('noMatch', language)}</AppText> : undefined}
          renderItem={({ item }) => row(item)}
        />
      )}

      <BottomSheet visible={selected !== null} onClose={() => setSelected(null)} title={selected ? displayName(selected, language) : undefined}>
        {selected ? <PlaceDetail key={selected.id} place={selected} onOpenPlace={open} onShowOnMap={showOnMap} /> : null}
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
  mapFrame: { marginTop: spacing.sm, overflow: 'hidden' },
  fill: { flex: 1 },
  mapFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  attribution: { position: 'absolute', left: spacing.sm, bottom: spacing.sm, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  mapButtons: { position: 'absolute', right: spacing.sm, top: spacing.sm, flexDirection: 'row', gap: spacing.sm },
  mapBtn: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 40, justifyContent: 'center' },
  mapBtnIcon: { borderRadius: radius.pill, padding: spacing.sm, minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  listTitle: { marginTop: spacing.md },
  listContent: { paddingBottom: spacing.xxl, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, marginHorizontal: spacing.lg, minHeight: 56 },
  badge: { width: 12, height: 40, borderRadius: 6 },
  rowText: { flex: 1, gap: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { width: '48%', borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs, minHeight: 92 },
  tileDot: { width: 14, height: 14, borderRadius: 7 },
});
