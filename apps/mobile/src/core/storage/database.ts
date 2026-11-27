import { openDatabaseAsync } from 'expo-sqlite';
import { MIGRATIONS } from './migration-list';
import { runMigrations, type MigrationResult } from './migrations';
import { serializeDatabase, type AppDatabase } from './serialized-db';

const DATABASE_NAME = 'mera-braj.db';

export interface OpenDatabase {
  /** The one shared connection behind a single lock (see serialized-db.ts). */
  readonly db: AppDatabase;
  readonly migration: MigrationResult;
}

let opening: Promise<OpenDatabase> | undefined;

/**
 * Opens the durable local database exactly once per process and brings it to the latest schema.
 * Concurrent callers share one in-flight open. A failed open is NOT cached, so a retry (for
 * example after the user frees storage) can succeed; the error is surfaced, never swallowed.
 *
 * Guest/account partitioning (separate owner namespaces) is built on `local_owners` in Phase 03.
 */
export function getDatabase(): Promise<OpenDatabase> {
  opening ??= open().catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

async function open(): Promise<OpenDatabase> {
  const raw = await openDatabaseAsync(DATABASE_NAME);
  // Per-connection settings. WAL lets readers and a writer coexist; the busy timeout makes a second
  // connection (for example the OS-started background location runtime) WAIT instead of failing at once
  // with "database is locked". Foreign keys are off by default in SQLite.
  await raw.execAsync('PRAGMA journal_mode = WAL;');
  await raw.execAsync('PRAGMA busy_timeout = 5000;');
  await raw.execAsync('PRAGMA foreign_keys = ON;');
  const db = serializeDatabase(raw);
  const migration = await runMigrations(db, MIGRATIONS);
  return { db, migration };
}
