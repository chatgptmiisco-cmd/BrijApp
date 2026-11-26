/**
 * Owner-change teardown registry (AUTH-07, INT-16). Whenever the active owner changes — sign-in,
 * sign-out, account switch, deletion — everything that holds owner-scoped state must stop and clear
 * it BEFORE the new owner becomes active: the location task, audio queue, sync worker, push token,
 * in-memory caches. Each feature registers a teardown here when it is built; nothing can be
 * forgotten because the switch runs them all.
 *
 * Teardowns are isolated: one failing never prevents the others, and the switch still completes
 * (a stuck teardown must not leave the previous owner's data reachable).
 */

export type OwnerChangeReason = 'sign-in' | 'sign-out' | 'account-switch' | 'account-deletion';

export interface OwnerChange {
  readonly fromOwnerId: string | null;
  readonly toOwnerId: string;
  readonly reason: OwnerChangeReason;
}

export type Teardown = (change: OwnerChange) => Promise<void> | void;

export interface TeardownFailure {
  readonly name: string;
  readonly error: unknown;
}

export class OwnerLifecycle {
  private readonly teardowns = new Map<string, Teardown>();

  /** Register (or replace) a named teardown. Returns an unregister function. */
  register(name: string, teardown: Teardown): () => void {
    this.teardowns.set(name, teardown);
    return () => {
      if (this.teardowns.get(name) === teardown) this.teardowns.delete(name);
    };
  }

  /** Run every teardown in registration order. Never throws; reports failures to the caller. */
  async runTeardowns(change: OwnerChange): Promise<TeardownFailure[]> {
    const failures: TeardownFailure[] = [];
    for (const [name, teardown] of [...this.teardowns]) {
      try {
        await teardown(change);
      } catch (error) {
        failures.push({ name, error });
      }
    }
    return failures;
  }

  get names(): string[] {
    return [...this.teardowns.keys()];
  }
}

/** Process-wide instance used by the app; tests create their own. */
export const ownerLifecycle = new OwnerLifecycle();
