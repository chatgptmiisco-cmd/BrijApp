import type { Trace, TracePoint } from '../../features/yatra/track-trace.ts';

/**
 * Pure geometry for drawing a journey on a map. GeoJSON order is [longitude, latitude]. Nothing here
 * changes stored data: it only describes points that were already accepted by the tracking pipeline.
 */

export type LngLat = readonly [number, number];
export type Bounds = readonly [LngLat, LngLat]; // [[west, south], [east, north]]

export function isValidLngLat(lon: number, lat: number): boolean {
  return (
    Number.isFinite(lon) && Number.isFinite(lat) && lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90
  );
}

const toLngLat = (p: TracePoint): LngLat => [p.lon, p.lat];

export interface RouteFeatures {
  /** Segments with at least 2 valid points, never joined to each other (a pause/gap is a visible break). */
  readonly line: GeoJSON.Feature<GeoJSON.MultiLineString> | null;
  readonly start: LngLat | null;
  readonly end: LngLat | null;
  readonly pointCount: number;
}

export function buildRouteFeatures(trace: Trace): RouteFeatures {
  const segments = trace.segments
    .map((s) => s.filter((p) => isValidLngLat(p.lon, p.lat)).map(toLngLat))
    .filter((s) => s.length > 0);
  const drawable = segments.filter((s) => s.length >= 2);
  const first = segments[0]?.[0] ?? null;
  const last = segments.at(-1)?.at(-1) ?? null;
  return {
    line:
      drawable.length > 0
        ? {
            type: 'Feature',
            properties: {},
            geometry: { type: 'MultiLineString', coordinates: drawable.map((s) => s.map((c) => [...c])) },
          }
        : null,
    start: first,
    end: last,
    pointCount: trace.pointCount,
  };
}

/** About 25 m: the smallest box the camera is fitted to, so a short walk is not magnified GPS noise. */
const MIN_SPAN_DEG = 0.00025;

export function boundsOf(points: readonly LngLat[]): Bounds | null {
  if (points.length === 0) return null;
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const [lon, lat] of points) {
    w = Math.min(w, lon);
    e = Math.max(e, lon);
    s = Math.min(s, lat);
    n = Math.max(n, lat);
  }
  const padLon = Math.max(0, (MIN_SPAN_DEG - (e - w)) / 2);
  const padLat = Math.max(0, (MIN_SPAN_DEG - (n - s)) / 2);
  return [
    [w - padLon, s - padLat],
    [e + padLon, n + padLat],
  ];
}

export function routeBounds(features: RouteFeatures): Bounds | null {
  const pts: LngLat[] = [];
  for (const line of features.line?.geometry.coordinates ?? []) {
    for (const c of line) pts.push([c[0]!, c[1]!]);
  }
  if (pts.length === 0) {
    if (features.start) pts.push(features.start);
    if (features.end) pts.push(features.end);
  }
  return boundsOf(pts);
}
