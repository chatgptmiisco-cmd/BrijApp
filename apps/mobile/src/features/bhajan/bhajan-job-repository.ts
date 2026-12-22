import { getDatabase } from '@/core/storage/database';
import { parseServerStatus, type GenMode, type LocalJob, type Phase, type ServerStatus } from './bhajan-jobs';

interface Row {
  id: string; owner_id: string; bhajan_id: string; mode: GenMode; idempotency_key: string; phase: Phase; status: string;
  server_job_id: string | null; error_code: string | null; output_path: string | null; output_file: string | null;
  output_ms: number | null; is_ai: number; engine: 'cloud' | 'device'; engine_version: string | null;
  report_json: string | null; stage: number | null; attempts: number; created_at: string; updated_at: string;
}

const COLS = 'id, owner_id, bhajan_id, mode, idempotency_key, phase, status, server_job_id, error_code, output_path, output_file, output_ms, is_ai, engine, engine_version, report_json, stage, attempts, created_at, updated_at';

const toJob = (r: Row): LocalJob => ({
  id: r.id, ownerId: r.owner_id, bhajanId: r.bhajan_id, mode: r.mode, idempotencyKey: r.idempotency_key, phase: r.phase,
  status: parseServerStatus(r.status), serverJobId: r.server_job_id, errorCode: r.error_code, outputPath: r.output_path,
  outputFile: r.output_file, outputMs: r.output_ms, isAi: r.is_ai === 1, engine: r.engine, engineVersion: r.engine_version,
  reportJson: r.report_json, stage: r.stage, attempts: r.attempts, createdAt: r.created_at, updatedAt: r.updated_at,
});

export interface JobPatch {
  phase?: Phase;
  status?: ServerStatus;
  serverJobId?: string | null;
  errorCode?: string | null;
  outputPath?: string | null;
  outputFile?: string | null;
  outputMs?: number | null;
  isAi?: boolean;
  engineVersion?: string | null;
  reportJson?: string | null;
  stage?: number | null;
  attempts?: number;
}

/** The storage the generation flow needs; an in-memory fake implements this in tests. */
export interface JobStore {
  insert(job: Pick<LocalJob, 'id' | 'ownerId' | 'bhajanId' | 'mode' | 'idempotencyKey'> & { engine?: 'cloud' | 'device' }, now: string): Promise<void>;
  get(ownerId: string, id: string): Promise<LocalJob | null>;
  listForBhajan(ownerId: string, bhajanId: string): Promise<LocalJob[]>;
  listOpen(ownerId: string): Promise<LocalJob[]>;
  update(ownerId: string, id: string, patch: JobPatch, now: string): Promise<void>;
}

export const bhajanJobRepository: JobStore = {
  async insert(job, now) {
    const { db } = await getDatabase();
    await db.runAsync(
      `INSERT INTO local_bhajan_jobs (id, owner_id, bhajan_id, mode, idempotency_key, phase, status, engine, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'QUEUED', ?, ?, ?)`,
      job.id, job.ownerId, job.bhajanId, job.mode, job.idempotencyKey, job.engine === 'device' ? 'TRACKING' : 'UPLOADING', job.engine ?? 'cloud', now, now,
    );
  },
  async get(ownerId, id) {
    const { db } = await getDatabase();
    const r = await db.getFirstAsync<Row>(`SELECT ${COLS} FROM local_bhajan_jobs WHERE owner_id = ? AND id = ?`, ownerId, id);
    return r ? toJob(r) : null;
  },
  async listForBhajan(ownerId, bhajanId) {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<Row>(
      `SELECT ${COLS} FROM local_bhajan_jobs WHERE owner_id = ? AND bhajan_id = ? ORDER BY created_at DESC`, ownerId, bhajanId,
    );
    return rows.map(toJob);
  },
  async listOpen(ownerId) {
    const { db } = await getDatabase();
    const rows = await db.getAllAsync<Row>(
      `SELECT ${COLS} FROM local_bhajan_jobs WHERE owner_id = ? AND phase <> 'DONE' ORDER BY created_at`, ownerId,
    );
    return rows.map(toJob);
  },
  async update(ownerId, id, p, now) {
    const sets: string[] = [];
    const args: (string | number | null)[] = [];
    const add = (col: string, v: string | number | null) => { sets.push(`${col} = ?`); args.push(v); };
    if (p.phase !== undefined) add('phase', p.phase);
    if (p.status !== undefined) add('status', p.status);
    if (p.serverJobId !== undefined) add('server_job_id', p.serverJobId);
    if (p.errorCode !== undefined) add('error_code', p.errorCode);
    if (p.outputPath !== undefined) add('output_path', p.outputPath);
    if (p.outputFile !== undefined) add('output_file', p.outputFile);
    if (p.outputMs !== undefined) add('output_ms', p.outputMs);
    if (p.isAi !== undefined) add('is_ai', p.isAi ? 1 : 0);
    if (p.engineVersion !== undefined) add('engine_version', p.engineVersion);
    if (p.reportJson !== undefined) add('report_json', p.reportJson);
    if (p.stage !== undefined) add('stage', p.stage);
    if (p.attempts !== undefined) add('attempts', p.attempts);
    if (!sets.length) return;
    add('updated_at', now);
    const { db } = await getDatabase();
    await db.runAsync(`UPDATE local_bhajan_jobs SET ${sets.join(', ')} WHERE owner_id = ? AND id = ?`, ...args, ownerId, id);
  },
};
