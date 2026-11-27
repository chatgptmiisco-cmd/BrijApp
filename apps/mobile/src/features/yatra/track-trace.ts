import type { MigrationDb } from '../../core/storage/migrations.ts';

/**
 * Drawing the path of a journey from its REAL stored GPS points. Nothing here invents, smooths or
 * interpolates: segments are kept apart (a pause, interruption, gap or jump is never joined by a
 * line, matching how distance is computed), and thinning only ever drops points, never moves them.
 */

export interface TracePoint {
  readonly lat: number;
  readonly lon: number;
}

export interface Trace {
  /** One list of points per recorded segment, in recording order. */
  readonly segments: readonly (readonly TracePoint[])[];
  /** Total points stored for the journey (before thinning). */
  readonly pointCount: number;
}

interface Row {
  segment_no: number;
  latitude: number;
  longitude: number;
}

/**
 * Loads the journey's points, enforcing ownership in the query. Long journeys are thinned to about
 * `maxPoints` (evenly, always keeping the first and last point of every segment) so drawing stays
 * cheap on a mid-range phone.
 */
export async function loadTrace(
  db: MigrationDb,
  ownerId: string,
  sessionId: string,
  maxPoints = 240,
): Promise<Trace> {
  const rows = await db.getAllAsync<Row>(
    `SELECT p.segment_no, p.latitude, p.longitude
       FROM local_points p
       JOIN local_sessions s ON s.id = p.session_id
      WHERE s.owner_id = ? AND p.session_id = ?
      ORDER BY p.seq`,
    ownerId,
    sessionId,
  );
  const stride = Math.max(1, Math.ceil(rows.length / Math.max(2, maxPoints)));

  const bySegment = new Map<number, Row[]>();
  for (const r of rows) {
    const list = bySegment.get(r.segment_no);
    if (list) list.push(r);
    else bySegment.set(r.segment_no, [r]);
  }

  const segments = [...bySegment.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, list]) =>
      list
        .filter((_, i) => i % stride === 0 || i === list.length - 1)
        .map((r): TracePoint => ({ lat: r.latitude, lon: r.longitude })),
    );
  return { segments, pointCount: rows.length };
}

export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
}

export interface ProjectedTrace {
  readonly segments: readonly (readonly ProjectedPoint[])[];
  /** First and last recorded point (for the start / current markers), or null when empty. */
  readonly first: ProjectedPoint | null;
  readonly last: ProjectedPoint | null;
}

/** Below this extent (about 10 m) the walk is drawn at a fixed scale instead of magnified GPS noise. */
const MIN_EXTENT_M = 10;
const M_PER_DEG_LAT = 111_320;

/**
 * Projects a trace into a `width` x `height` box with `padding`, north up, one uniform scale
 * (distances are not distorted), centred. An equirectangular projection around the trace's own
 * latitude is accurate to well under a pixel at walking scale.
 */
export function projectTrace(
  trace: Trace,
  width: number,
  height: number,
  padding: number,
): ProjectedTrace {
  const all = trace.segments.flat();
  if (all.length === 0) return { segments: [], first: null, last: null };

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of all) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const midLat = (minLat + maxLat) / 2;
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((midLat * Math.PI) / 180);
  const realX = (maxLon - minLon) * mPerDegLon;
  const realY = (maxLat - minLat) * M_PER_DEG_LAT;
  // the scale never magnifies below MIN_EXTENT_M, but the drawing is centred on the REAL extent
  const spanX = Math.max(realX, MIN_EXTENT_M);
  const spanY = Math.max(realY, MIN_EXTENT_M);

  const innerW = Math.max(1, width - padding * 2);
  const innerH = Math.max(1, height - padding * 2);
  const scale = Math.min(innerW / spanX, innerH / spanY);
  const offsetX = (width - realX * scale) / 2;
  const offsetY = (height - realY * scale) / 2;

  const project = (p: TracePoint): ProjectedPoint => ({
    x: offsetX + (p.lon - minLon) * mPerDegLon * scale,
    y: offsetY + (maxLat - p.lat) * M_PER_DEG_LAT * scale,
  });

  const segments = trace.segments.map((segment) => segment.map(project));
  const last = trace.segments.at(-1)?.at(-1);
  const first = trace.segments[0]?.[0];
  return {
    segments,
    first: first ? project(first) : null,
    last: last ? project(last) : null,
  };
}
