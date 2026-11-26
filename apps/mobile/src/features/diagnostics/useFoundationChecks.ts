import { useEffect, useState } from 'react';
import { credentialStore } from '@/core/auth/secure-credentials';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('diagnostics');

export type CheckState =
  { status: 'running' } | { status: 'pass'; detail: string } | { status: 'fail'; detail: string };

export interface FoundationChecks {
  readonly database: CheckState;
  readonly secureStore: CheckState;
}

const PROBE_OWNER = 'diagnostic-probe-owner';

async function checkDatabase(): Promise<CheckState> {
  try {
    const { db, migration } = await getDatabase();
    const fk = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys;');
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    return {
      status: fk?.foreign_keys === 1 ? 'pass' : 'fail',
      detail: `schema v${migration.currentVersion} · tables: ${tables.map((t) => t.name).join(', ')} · foreign_keys=${fk?.foreign_keys ?? '?'}`,
    };
  } catch (error) {
    log.error('database check failed', error);
    return { status: 'fail', detail: error instanceof Error ? error.message : 'unknown error' };
  }
}

/** Writes, reads back and deletes a random non-sensitive probe value. */
async function checkSecureStore(): Promise<CheckState> {
  try {
    if (!(await credentialStore.isAvailable())) {
      return { status: 'fail', detail: 'SecureStore reports unavailable on this device' };
    }
    const probe = `probe-${Math.random().toString(36).slice(2)}`;
    await credentialStore.set(PROBE_OWNER, 'session', probe);
    const read = await credentialStore.get(PROBE_OWNER, 'session');
    await credentialStore.remove(PROBE_OWNER, 'session');
    const gone = await credentialStore.get(PROBE_OWNER, 'session');
    const ok = read === probe && gone === null;
    return {
      status: ok ? 'pass' : 'fail',
      detail: ok ? 'write/read/delete round-trip ok' : 'round-trip mismatch',
    };
  } catch (error) {
    log.error('secure store check failed', error);
    return { status: 'fail', detail: error instanceof Error ? error.message : 'unknown error' };
  }
}

export function useFoundationChecks(): FoundationChecks {
  const [checks, setChecks] = useState<FoundationChecks>({
    database: { status: 'running' },
    secureStore: { status: 'running' },
  });

  useEffect(() => {
    let cancelled = false;
    void checkDatabase().then((database) => {
      if (!cancelled) setChecks((c) => ({ ...c, database }));
    });
    void checkSecureStore().then((secureStore) => {
      if (!cancelled) setChecks((c) => ({ ...c, secureStore }));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return checks;
}
