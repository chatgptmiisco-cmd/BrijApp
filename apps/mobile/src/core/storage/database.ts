import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS } from './migration-list';
import { runMigrations, type MigrationResult } from './migrations';

const DATABASE_NAME = 'mera-braj.db';

export interface OpenDatabase {
  readonly db: SQLiteDatabase;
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
  const db = await openDatabaseAsync(DATABASE_NAME);
  // Foreign keys are a per-connection setting in SQLite and are off by default.
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const migration = await runMigrations(db, MIGRATIONS);
  return { db, migration };
}
