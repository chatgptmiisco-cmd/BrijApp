import type { Fix } from '@mera-braj/tracking-core';
import { dispatchFix, type DispatchFailure, type FixConsumer, type LeaseRegistry, type Purpose } from './lease-registry.ts';

/**
 * How optional location consumers (Shravan narration, Passport visit suggestions) receive validated
 * fixes from the ONE shared native task. A consumer only receives fixes while its purpose holds a
 * lease, never starts its own watcher, and a failure in it cannot reach Yatra's durable write
 * (Yatra is stored first, then this runs, with each consumer isolated).
 *
 * Consumers live in the app's JS runtime; a cold background runtime has no registered consumers, so
 * nothing optional runs there and Yatra recording is unaffected.
 */
const consumers: Partial<Record<Purpose, FixConsumer<Fix>>> = {};

/** Register the single consumer for a purpose. Returns the function that unregisters it. */
export function registerFixConsumer(purpose: Purpose, consumer: FixConsumer<Fix>): () => void {
  consumers[purpose] = consumer;
  return () => {
    if (consumers[purpose] === consumer) delete consumers[purpose];
  };
}

/** Deliver fixes (oldest first) to the registered consumers. Yatra itself is persisted elsewhere. */
export async function publishFixes(
  registry: LeaseRegistry,
  generation: number,
  fixes: readonly Fix[],
): Promise<DispatchFailure[]> {
  const registered: Partial<Record<Purpose, FixConsumer<Fix>>> = { ...consumers };
  // Yatra is excluded: it is handled by the durable ingest path before this is called.
  delete registered.yatra;
  const failures: DispatchFailure[] = [];
  for (const fix of fixes) {
    failures.push(...(await dispatchFix(registry, generation, fix, registered)));
  }
  return failures;
}
