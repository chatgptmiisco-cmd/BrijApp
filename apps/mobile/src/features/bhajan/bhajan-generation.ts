/**
 * The generation engine: runs a Mera Bhajan request from "Make my song" to a finished file on the phone, and keeps
 * going after an app restart. Pure of React and of native modules; everything it needs is injected, so the same code is
 * tested with fakes and run for real by bhajan-runtime.ts.
 *
 * Guarantees:
 *  - the request is written to the phone's database BEFORE anything is sent; a restart resumes it with the SAME
 *    idempotency key, so a request is never charged or run twice;
 *  - progress is followed with Realtime when it works and with polling regardless (a dead socket never stalls a job);
 *  - a failure the person can fix (network) keeps the job so "Try again" continues it; permanent ones say why;
 *  - cancelling before the server has the job costs nothing; after that it asks the server to stop.
 */
import { CloudError, type BhajanCloud, type ConsentRecord, type ServerJob } from './bhajan-cloud-types.ts';
import type { BhajanSettings } from './bhajan-catalogue.ts';
import { effectiveInstruments } from './bhajan-catalogue.ts';
import type { JobPatch, JobStore } from './bhajan-job-repository.ts';
import {
  CONTENT_TYPE, pollDelayMs, requestParams, sourcePath, uploadFormatOf, isRetryable,
  type GenMode, type LocalJob,
} from './bhajan-jobs.ts';
const MAX_BYTES = 41_943_040;

export interface BhajanInfo {
  readonly id: string;
  readonly title: string;
  readonly fileName: string;
  readonly durationMs: number;
  readonly settings: BhajanSettings;
  readonly lyrics: string | null;
}

export interface GenerationEnv {
  readonly cloud: BhajanCloud;
  readonly store: JobStore;
  readonly bhajan: (ownerId: string, id: string) => Promise<BhajanInfo | null>;
  readonly files: {
    read(ownerId: string, fileName: string): Promise<ArrayBuffer | null>;
    /** Downloads the finished song into the private folder; returns its file name, or null. */
    saveOutput(ownerId: string, jobId: string, url: string): Promise<string | null>;
  };
  readonly uuid: () => string;
  readonly now: () => string;
  readonly sleep: (ms: number) => Promise<void>;
  readonly language: () => string;
  readonly log: { warn(message: string, error?: unknown): void; error(message: string, error?: unknown): void };
}

const TERMINAL = new Set(['COMPLETED', 'FAILED', 'CANCELLED']);

export function createGenerationEngine(env: GenerationEnv) {
  const log = env.log;
  const running = new Set<string>();
  const userCancelled = new Set<string>();
  const progress = new Map<string, number>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const patch = async (job: LocalJob, p: JobPatch) => {
    await env.store.update(job.ownerId, job.id, p, env.now());
    emit();
  };

  async function stepUpload(job: LocalJob): Promise<void> {
    const userId = await env.cloud.userId();
    if (!userId) return void (await patch(job, { errorCode: 'not_signed_in' }));
    const b = await env.bhajan(job.ownerId, job.bhajanId);
    if (!b) return void (await patch(job, { errorCode: 'other' }));
    const fmt = uploadFormatOf(b.fileName);
    if (!fmt) return void (await patch(job, { errorCode: 'unsupported_format' }));
    const bytes = await env.files.read(job.ownerId, b.fileName);
    if (!bytes || bytes.byteLength === 0) return void (await patch(job, { errorCode: 'other' }));
    if (bytes.byteLength > MAX_BYTES) return void (await patch(job, { errorCode: 'bad_recording' }));
    try {
      await env.cloud.upload(sourcePath(userId, b.id, fmt), bytes, CONTENT_TYPE[fmt], (f) => {
        progress.set(job.id, f);
        emit();
      });
    } catch (e) {
      return void (await patch(job, { errorCode: e instanceof CloudError ? e.code : 'network' }));
    }
    if (userCancelled.has(job.id)) return;
    await patch(job, { phase: 'SUBMITTING', errorCode: null });
  }

  async function stepSubmit(job: LocalJob): Promise<void> {
    const userId = await env.cloud.userId();
    if (!userId) return void (await patch(job, { errorCode: 'not_signed_in' }));
    const b = await env.bhajan(job.ownerId, job.bhajanId);
    const fmt = b ? uploadFormatOf(b.fileName) : null;
    if (!b || !fmt) return void (await patch(job, { errorCode: 'other' }));
    if (job.mode === 'ai_voice' && !b.lyrics?.trim()) return void (await patch(job, { errorCode: 'lyrics_required' }));
    try {
      const r = await env.cloud.generate({
        bhajanId: b.id, mode: job.mode, title: b.title, idempotencyKey: job.idempotencyKey,
        recording: { path: sourcePath(userId, b.id, fmt), format: fmt, bytes: (await env.files.read(job.ownerId, b.fileName))?.byteLength ?? 1, durationMs: b.durationMs },
        params: requestParams(job.mode, b.settings, effectiveInstruments(b.settings)),
        ...(job.mode === 'ai_voice' ? { lyrics: { body: b.lyrics ?? '', language: env.language() } } : {}),
      });
      if (userCancelled.has(job.id)) {
        await env.cloud.cancel(r.jobId).catch(() => undefined);
        return;
      }
      await patch(job, { serverJobId: r.jobId, phase: 'TRACKING', status: 'QUEUED', errorCode: null });
    } catch (e) {
      await patch(job, { errorCode: e instanceof CloudError ? e.code : 'network' });
    }
  }

  async function finish(job: LocalJob, sj: ServerJob): Promise<void> {
    if (sj.status === 'COMPLETED') {
      let out = null;
      for (let i = 0; i < 5 && !out; i++) {
        try { out = await env.cloud.fetchOutput(sj.id); } catch { /* retried */ }
        if (!out) await env.sleep(1500);
      }
      if (!out) return void (await patch(job, { status: 'FAILED', phase: 'DONE', errorCode: 'other' }));
      let file: string | null = null;
      try {
        file = await env.files.saveOutput(job.ownerId, job.id, await env.cloud.signedUrl(out.storagePath, 3600));
      } catch (e) {
        log.warn('could not copy the finished song to the phone yet', e); // playable later through ensureLocalOutput
      }
      return void (await patch(job, { status: 'COMPLETED', phase: 'DONE', outputPath: out.storagePath, outputFile: file, outputMs: out.durationMs, isAi: out.isAi, errorCode: null }));
    }
    await patch(job, { status: sj.status, phase: 'DONE', errorCode: sj.status === 'FAILED' ? (sj.errorCategory ?? 'other') : null });
  }

  async function stepTrack(job: LocalJob): Promise<void> {
    const sid = job.serverJobId;
    if (!sid) return void (await patch(job, { phase: 'SUBMITTING' }));
    let wake: (() => void) | null = null;
    let pushed: ServerJob | null = null;
    const unsubscribe = env.cloud.subscribe(sid, (sj) => {
      pushed = sj;
      wake?.();
    });
    let last = job.status;
    let attempt = 0;
    try {
      for (;;) {
        let sj: ServerJob | null = pushed;
        pushed = null;
        if (!sj) {
          try {
            sj = await env.cloud.fetchJob(sid);
          } catch {
            sj = null; // network: keep trying with backoff; the job is on the server regardless
            await Promise.race([env.sleep(pollDelayMs(attempt++)), new Promise<void>((r) => { wake = r; })]);
            wake = null;
            continue;
          }
          if (!sj) return void (await patch(job, { status: 'FAILED', phase: 'DONE', errorCode: 'other' }));
        }
        if (sj.status !== last) {
          last = sj.status;
          attempt = 0;
          if (!TERMINAL.has(sj.status)) await patch(job, { status: sj.status });
        }
        if (TERMINAL.has(sj.status)) return await finish(job, sj);
        await Promise.race([env.sleep(pollDelayMs(attempt++)), new Promise<void>((r) => { wake = r; })]);
        wake = null;
      }
    } finally {
      unsubscribe();
    }
  }

  async function drive(ownerId: string, jobId: string): Promise<void> {
    if (running.has(jobId)) return;
    running.add(jobId);
    try {
      for (let guard = 0; guard < 50; guard++) {
        const job = await env.store.get(ownerId, jobId);
        if (!job || job.phase === 'DONE') return;
        if (job.errorCode && job.phase !== 'TRACKING') return; // waits for "Try again" or a dismissal
        if (job.phase === 'UPLOADING') await stepUpload(job);
        else if (job.phase === 'SUBMITTING') await stepSubmit(job);
        else await stepTrack(job);
      }
    } catch (e) {
      log.error('generation loop crashed', e);
    } finally {
      running.delete(jobId);
      progress.delete(jobId);
      emit();
    }
  }

  /** Starts a request. If this bhajan already has an unfinished request for this mode, that one is returned. */
  async function start(ownerId: string, bhajanId: string, mode: GenMode): Promise<string> {
    const existing = (await env.store.listForBhajan(ownerId, bhajanId)).find((j) => j.engine === 'cloud' && j.mode === mode && j.phase !== 'DONE');
    if (existing) {
      void drive(ownerId, existing.id);
      return existing.id;
    }
    const id = env.uuid();
    await env.store.insert({ id, ownerId, bhajanId, mode, idempotencyKey: `${id}-${env.uuid().slice(0, 8)}` }, env.now());
    emit();
    void drive(ownerId, id);
    return id;
  }

  return {
    onChange(l: () => void): () => void {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    progressOf: (jobId: string): number | undefined => progress.get(jobId),

    /** Records the choice locally and on the server (the server refuses uploads and jobs without it). */
    async grantConsent(record: ConsentRecord): Promise<void> {
      const userId = await env.cloud.userId();
      if (!userId) throw new CloudError('not_signed_in');
      await env.cloud.recordConsent(userId, record);
    },

    start,

    /** Picks up everything unfinished (app start, coming to the foreground, opening a bhajan). */
    async resume(ownerId: string): Promise<void> {
      for (const j of await env.store.listOpen(ownerId)) {
        if (j.engine !== 'cloud') continue; // on-device jobs belong to the local engine
        if (j.errorCode && j.phase !== 'TRACKING') continue;
        void drive(ownerId, j.id);
      }
    },

    /** "Try again": continues a job stuck on a fixable error, or starts a fresh request after a failure/cancel. */
    async retry(ownerId: string, jobId: string): Promise<string | null> {
      const j = await env.store.get(ownerId, jobId);
      if (!j) return null;
      if (j.phase !== 'DONE') {
        if (!isRetryable(j.errorCode)) return null;
        await patch(j, { errorCode: null });
        void drive(ownerId, j.id);
        return j.id;
      }
      return start(ownerId, j.bhajanId, j.mode);
    },

    /** Stops a request. Before the server has it nothing was started; after that the server is asked to stop. */
    async cancel(ownerId: string, jobId: string): Promise<void> {
      const j = await env.store.get(ownerId, jobId);
      if (!j || j.phase === 'DONE') return;
      userCancelled.add(jobId);
      if (!j.serverJobId) {
        await patch(j, { status: 'CANCELLED', phase: 'DONE', errorCode: null });
        return;
      }
      const result = await env.cloud.cancel(j.serverJobId);
      if (result === 'CANCELLED') await patch(j, { status: 'CANCELLED', phase: 'DONE' });
      else {
        await patch(j, { status: 'CANCEL_REQUESTED' });
        void drive(ownerId, jobId);
      }
    },

    /** Dismisses a job that cannot continue (so it no longer blocks a new request). */
    async dismiss(ownerId: string, jobId: string): Promise<void> {
      const j = await env.store.get(ownerId, jobId);
      if (j && j.phase !== 'DONE' && !j.serverJobId) await patch(j, { status: 'CANCELLED', phase: 'DONE', errorCode: null });
    },

    /** A finished song whose copy on the phone is missing (new phone, cleared storage, failed download): fetch it again. */
    async ensureLocalOutput(ownerId: string, jobId: string): Promise<string | null> {
      const j = await env.store.get(ownerId, jobId);
      if (!j?.outputPath) return null;
      if (j.outputFile) return j.outputFile;
      const file = await env.files.saveOutput(ownerId, j.id, await env.cloud.signedUrl(j.outputPath, 3600));
      if (file) await patch(j, { outputFile: file });
      return file;
    },
  };
}

export type GenerationEngine = ReturnType<typeof createGenerationEngine>;
