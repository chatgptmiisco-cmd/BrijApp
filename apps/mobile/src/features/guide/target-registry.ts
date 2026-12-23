import { type RefObject } from 'react';
import { type HostInstance } from 'react-native';

/**
 * Where the guide can find things on screen. A `<TourTarget id>` registers its native view here while it is mounted; the overlay asks
 * for its rectangle (in window coordinates) whenever it needs to point at it. A target that is not mounted simply measures as null,
 * and the guide shows a plain card instead of a spotlight (nothing ever breaks because a screen changed).
 */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const targets = new Map<string, RefObject<HostInstance | null>[]>();
const touchListeners = new Set<(id: string) => void>();

export function registerTarget(id: string, ref: RefObject<HostInstance | null>): () => void {
  const list = targets.get(id) ?? [];
  list.push(ref);
  targets.set(id, list);
  return () => {
    const current = targets.get(id);
    if (!current) return;
    const next = current.filter((r) => r !== ref);
    if (next.length === 0) targets.delete(id);
    else targets.set(id, next);
  };
}

export function hasTarget(id: string): boolean {
  return (targets.get(id)?.length ?? 0) > 0;
}

/** Rectangle of the most recently mounted target with this id, or null when it is missing, empty or has no layout yet. */
export function measureTarget(id: string): Promise<Rect | null> {
  const list = targets.get(id);
  const view = list?.[list.length - 1]?.current;
  if (!view) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      view.measureInWindow((x, y, w, h) => {
        if (![x, y, w, h].every(Number.isFinite) || w < 2 || h < 2) resolve(null);
        else resolve({ x, y, w, h });
      });
    } catch {
      resolve(null);
    }
  });
}

export function onTargetTouched(listener: (id: string) => void): () => void {
  touchListeners.add(listener);
  return () => touchListeners.delete(listener);
}

export function notifyTargetTouched(id: string): void {
  for (const l of touchListeners) l(id);
}
