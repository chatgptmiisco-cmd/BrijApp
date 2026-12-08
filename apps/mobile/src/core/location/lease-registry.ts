/**
 * Pure core of the shared LocationCoordinator (spec §26, owner's prompt §13).
 *
 * Exactly ONE native location task exists per process. Yatra, Shravan and Passport each hold an
 * explicit, purpose-labelled LEASE; the coordinator derives what the single task must do from the
 * set of active leases, and stops it the moment none remain. No consumer can keep location alive
 * after releasing, and none can silently upgrade the policy for the others.
 *
 * This module has no Expo imports: the native binding (expo-location + TaskManager) is a thin
 * adapter on top, validated on real devices in Phase 05/16. It is unit-tested here so the rules
 * (one lease per purpose, stop-all, stale-callback rejection, consumer isolation) hold regardless
 * of OS behaviour.
 */

/**
 * `presence` is the opt-in always-on location (daily distance and the nearby-town suggestions). It is
 * stored directly by the background task from the database, not through the fix bus.
 */
export type Purpose = 'yatra' | 'shravan' | 'passport' | 'presence';

/** Dispatch order: the durable consumer (Yatra) always runs before optional ones. */
export const DISPATCH_ORDER: readonly Purpose[] = ['yatra', 'shravan', 'passport', 'presence'];

export interface LeaseRequest {
  readonly purpose: Purpose;
  readonly sessionId: string;
  /** Needs updates while the screen is locked / app in background. */
  readonly background: boolean;
  readonly accuracy: 'high' | 'balanced';
  /** Version of the consent/explanation the user agreed to for THIS purpose. */
  readonly consentVersion: string;
}

export interface Lease extends LeaseRequest {
  readonly id: string;
}

export interface LocationPolicy {
  readonly background: boolean;
  readonly accuracy: 'high' | 'balanced';
  /** Purposes currently being served (also drives the honest foreground-service notification). */
  readonly purposes: readonly Purpose[];
}

export type StopReason = 'user' | 'revoked' | 'logout' | 'account-switch' | 'fatal';

export type AcquireResult =
  | { readonly granted: true; readonly lease: Lease; readonly policy: LocationPolicy }
  | { readonly granted: false; readonly reason: 'ALREADY_ACTIVE' | 'PERMISSION_REVOKED' };

/** What any consumer (UI, Shravan, Passport) may observe about location. It never contains coordinates. */
export interface LocationStatus {
  readonly active: boolean;
  readonly purposes: readonly Purpose[];
  readonly background: boolean;
  readonly permissionRevoked: boolean;
  readonly generation: number;
}

export type StatusListener = (status: LocationStatus) => void;

export class LeaseRegistry {
  private listeners = new Set<StatusListener>();
  private leases = new Map<string, Lease>();
  private nextId = 1;
  private permissionRevoked = false;
  /** Bumped on every full stop. A callback carrying an older generation is stale and dropped. */
  private currentGeneration = 1;

  get generation(): number {
    return this.currentGeneration;
  }

  status(): LocationStatus {
    const policy = this.policy();
    return {
      active: policy !== null,
      purposes: policy?.purposes ?? [],
      background: policy?.background ?? false,
      permissionRevoked: this.permissionRevoked,
      generation: this.currentGeneration,
    };
  }

  /** Observe changes to the set of active purposes. A throwing listener never affects the others. */
  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const status = this.status();
    for (const listener of [...this.listeners]) {
      try {
        listener(status);
      } catch {
        // a bad observer must not break location handling
      }
    }
  }

  /** The policy the single native task must follow, or null when it must be stopped. */
  policy(): LocationPolicy | null {
    if (this.leases.size === 0) return null;
    const all = [...this.leases.values()];
    return {
      background: all.some((l) => l.background),
      accuracy: all.some((l) => l.accuracy === 'high') ? 'high' : 'balanced',
      purposes: DISPATCH_ORDER.filter((p) => all.some((l) => l.purpose === p)),
    };
  }

  acquire(request: LeaseRequest): AcquireResult {
    if (this.permissionRevoked) return { granted: false, reason: 'PERMISSION_REVOKED' };
    // One active session per purpose (YAT-01): a second Yatra can never start while one runs.
    if ([...this.leases.values()].some((l) => l.purpose === request.purpose)) {
      return { granted: false, reason: 'ALREADY_ACTIVE' };
    }
    const lease: Lease = { ...request, id: `lease-${this.nextId++}` };
    this.leases.set(lease.id, lease);
    const policy = this.policy();
    if (!policy) throw new Error('unreachable: a lease was just added');
    this.notify();
    return { granted: true, lease, policy };
  }

  /** Releases one lease. Returns the new policy (null means: stop the native task). */
  release(leaseId: string): LocationPolicy | null {
    const had = this.leases.delete(leaseId);
    if (had) this.notify();
    return this.policy();
  }

  /** The user (or the OS) removed location permission: drop everything and refuse new leases. */
  revokePermission(): void {
    this.stopAll();
    this.permissionRevoked = true;
    this.notify();
  }

  /** Permission was granted again (e.g. via Settings). */
  restorePermission(): void {
    this.permissionRevoked = false;
    this.notify();
  }

  /** Stop everything (global "stop location features", logout, account switch, fatal error). */
  stopAll(): void {
    this.leases.clear();
    this.currentGeneration += 1;
    this.notify();
  }

  /** True while a callback from this generation may still be processed. */
  isCurrent(generation: number): boolean {
    return generation === this.currentGeneration;
  }

  activeLease(purpose: Purpose): Lease | undefined {
    return [...this.leases.values()].find((l) => l.purpose === purpose);
  }
}

export type FixConsumer<F> = (fix: F) => void | Promise<void>;

export interface DispatchFailure {
  readonly purpose: Purpose;
  readonly error: unknown;
}

/**
 * Deliver one fix to the active consumers in DISPATCH_ORDER. A failure in one consumer is isolated:
 * it is reported but never stops the others, so a bug in audio or Passport can never cost a Yatra
 * point. Yatra runs (and is awaited) first so its durable write precedes any optional work.
 */
export async function dispatchFix<F>(
  registry: LeaseRegistry,
  generation: number,
  fix: F,
  consumers: Partial<Record<Purpose, FixConsumer<F>>>,
): Promise<DispatchFailure[]> {
  if (!registry.isCurrent(generation)) return []; // stale callback after a stop: drop silently
  const failures: DispatchFailure[] = [];
  for (const purpose of DISPATCH_ORDER) {
    const consumer = consumers[purpose];
    if (!consumer || !registry.activeLease(purpose)) continue;
    try {
      await consumer(fix);
    } catch (error) {
      failures.push({ purpose, error });
    }
  }
  return failures;
}
