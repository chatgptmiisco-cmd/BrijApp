/**
 * Versioned, transactional SQLite migration engine.
 *
 * Deliberately free of Expo/React imports (and of relative runtime imports) so it can be exercised
 * against a real SQLite engine in plain Node tests. The Expo `SQLiteDatabase` satisfies
 * `MigrationDb` structurally.
 *
 * Guarantees (spec §7.4 / architecture §8):
 *  - Each migration and its `schema_migrations` row commit in ONE transaction: a crash leaves the
 *    database either fully before or fully after that migration, never half-applied.
 *  - An applied migration whose SQL has since been edited (checksum mismatch) is rejected.
 *  - A database containing migrations this build does not know about (an older app opened a newer
 *    database) is rejected instead of being "downgraded" or silently ignored.
 *  - There is no destructive fallback: on any failure the database is left as-is and the error is
 *    surfaced so the app can show an actionable message.
 */

export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

export interface SqlExecutor {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T[]>;
}

export interface MigrationDb extends SqlExecutor {
  withExclusiveTransactionAsync(task: (txn: SqlExecutor) => Promise<void>): Promise<void>;
}

export type MigrationErrorCode =
  'INVALID_MIGRATION_LIST' | 'CHECKSUM_MISMATCH' | 'DATABASE_NEWER_THAN_APP' | 'MIGRATION_FAILED';

export class MigrationError extends Error {
  readonly code: MigrationErrorCode;
  constructor(code: MigrationErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'MigrationError';
    this.code = code;
  }
}

interface AppliedRow {
  version: number;
  name: string;
  checksum: string;
}

/**
 * FNV-1a (32-bit) over UTF-16 code units. Detects accidental or unreviewed edits to an already
 * applied migration. It is an integrity check, NOT a security control.
 */
export function checksumOf(sql: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < sql.length; i++) {
    hash ^= sql.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Versions must be 1..N, contiguous, strictly increasing, with unique non-empty names. */
export function validateMigrationList(migrations: readonly Migration[]): void {
  const names = new Set<string>();
  migrations.forEach((m, index) => {
    if (m.version !== index + 1) {
      throw new MigrationError(
        'INVALID_MIGRATION_LIST',
        `Migration at position ${index + 1} has version ${m.version}; versions must be contiguous from 1`,
      );
    }
    if (m.name.trim() === '' || names.has(m.name)) {
      throw new MigrationError(
        'INVALID_MIGRATION_LIST',
        `Migration ${m.version} has an empty or duplicate name`,
      );
    }
    if (m.sql.trim() === '') {
      throw new MigrationError('INVALID_MIGRATION_LIST', `Migration ${m.version} has empty SQL`);
    }
    names.add(m.name);
  });
}

/** Pure planner: which migrations still have to run, or why the database cannot be opened. */
export function planMigrations(
  all: readonly Migration[],
  applied: readonly AppliedRow[],
): Migration[] {
  validateMigrationList(all);
  const byVersion = new Map(all.map((m) => [m.version, m]));
  const sortedApplied = [...applied].sort((a, b) => a.version - b.version);

  sortedApplied.forEach((row, index) => {
    if (row.version !== index + 1) {
      throw new MigrationError(
        'DATABASE_NEWER_THAN_APP',
        `Database history has a gap before version ${row.version}`,
      );
    }
    const known = byVersion.get(row.version);
    if (!known) {
      throw new MigrationError(
        'DATABASE_NEWER_THAN_APP',
        `Database has migration ${row.version} ("${row.name}") unknown to this app version; update the app`,
      );
    }
    if (known.name !== row.name || checksumOf(known.sql) !== row.checksum) {
      throw new MigrationError(
        'CHECKSUM_MISMATCH',
        `Applied migration ${row.version} ("${row.name}") no longer matches the shipped migration`,
      );
    }
  });

  return all.filter((m) => m.version > sortedApplied.length);
}

export interface MigrationResult {
  readonly appliedNow: readonly number[];
  readonly currentVersion: number;
}

const CREATE_HISTORY_TABLE = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY NOT NULL,
  name       TEXT    NOT NULL,
  checksum   TEXT    NOT NULL,
  applied_at TEXT    NOT NULL
);`;

export async function runMigrations(
  db: MigrationDb,
  migrations: readonly Migration[],
  now: () => Date = () => new Date(),
): Promise<MigrationResult> {
  validateMigrationList(migrations);
  await db.execAsync(CREATE_HISTORY_TABLE);

  const applied = await db.getAllAsync<AppliedRow>(
    'SELECT version, name, checksum FROM schema_migrations ORDER BY version',
  );
  const pending = planMigrations(migrations, applied);

  const appliedNow: number[] = [];
  for (const migration of pending) {
    try {
      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.execAsync(migration.sql);
        await txn.runAsync(
          'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)',
          migration.version,
          migration.name,
          checksumOf(migration.sql),
          now().toISOString(),
        );
      });
    } catch (cause) {
      throw new MigrationError(
        'MIGRATION_FAILED',
        `Migration ${migration.version} ("${migration.name}") failed and was rolled back`,
        { cause },
      );
    }
    appliedNow.push(migration.version);
  }

  return {
    appliedNow,
    currentVersion: appliedNow.length > 0 ? (appliedNow.at(-1) ?? 0) : applied.length,
  };
}
