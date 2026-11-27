import type { MigrationDb, SqlExecutor } from './migrations.ts';

/**
 * One connection, one lock.
 *
 * Why: expo-sqlite's `withExclusiveTransactionAsync` opens a SECOND connection for every transaction.
 * While it writes, any read or write on the main connection fails with "database is locked" (SQLite
 * error 5): a location batch being stored collided with the journey list loading. Running transactions
 * on the main connection avoids that, but then a statement from elsewhere could slip INTO an open
 * transaction (and be rolled back with it). So every operation goes through one async lock; a
 * transaction holds the lock for its whole duration and its statements run directly on the connection.
 *
 * Deliberately free of Expo imports so it is tested against a real SQLite engine in plain Node.
 *
 * Rule for callers: inside a transaction task use ONLY the `txn` argument, never the outer `db`. A
 * nested call would wait for a lock its own caller holds; the watchdog below turns that into an error
 * instead of a frozen app.
 */

export interface RawDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
}

export interface AppDatabase extends MigrationDb {
  getFirstAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
}

export class DatabaseBusyError extends Error {
  constructor() {
    super('The local database is busy (possible nested use inside a transaction)');
    this.name = 'DatabaseBusyError';
  }
}

export function serializeDatabase(raw: RawDb, options: { lockTimeoutMs?: number } = {}): AppDatabase {
  const lockTimeoutMs = options.lockTimeoutMs ?? 20_000;
  let tail: Promise<void> = Promise.resolve();

  function withLock<T>(work: () => Promise<T>): Promise<T> {
    const previous = tail;
    let release!: () => void;
    tail = new Promise<void>((resolve) => {
      release = resolve;
    });

    return new Promise<T>((resolve, reject) => {
      let started = false;
      const timer = setTimeout(() => {
        if (!started) {
          started = true; // abandon this waiter; it must not run later
          release();
          reject(new DatabaseBusyError());
        }
      }, lockTimeoutMs);

      void previous.then(async () => {
        clearTimeout(timer);
        if (started) {
          return; // already timed out and released
        }
        started = true;
        try {
          resolve(await work());
        } catch (error) {
          reject(error);
        } finally {
          release();
        }
      });
    });
  }

  const direct: SqlExecutor = {
    execAsync: (sql) => raw.execAsync(sql),
    runAsync: (sql, ...p) => raw.runAsync(sql, ...p),
    getAllAsync: <T>(sql: string, ...p: (string | number | null)[]) => raw.getAllAsync<T>(sql, ...p),
  };

  return {
    execAsync: (sql) => withLock(() => raw.execAsync(sql)),
    runAsync: (sql, ...p) => withLock(() => raw.runAsync(sql, ...p)),
    getAllAsync: <T>(sql: string, ...p: (string | number | null)[]) =>
      withLock(() => raw.getAllAsync<T>(sql, ...p)),
    getFirstAsync: <T>(sql: string, ...p: (string | number | null)[]) =>
      withLock(() => raw.getFirstAsync<T>(sql, ...p)),
    withExclusiveTransactionAsync: (task) =>
      withLock(async () => {
        await raw.execAsync('BEGIN IMMEDIATE');
        try {
          await task(direct);
          await raw.execAsync('COMMIT');
        } catch (error) {
          try {
            await raw.execAsync('ROLLBACK');
          } catch {
            // keep the original error; a failed rollback leaves nothing committed
          }
          throw error;
        }
      }),
  };
}
