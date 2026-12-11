/**
 * Mode A on the phone: "My own voice" is made by the native engine (modules/expo-bhajan-engine) with no network, no
 * account, no server job and no quota. This file is the app-side driver; like bhajan-generation.ts it is pure of React and
 * of native modules (everything is injected), so it is tested with fakes and run for real by bhajan-runtime.ts.
 *
 * Guarantees:
 *  - the original recording is never modified or moved; the song is a NEW file, written atomically by the engine
 *    (a half-written file never exists under its final name), and a job is marked COMPLETED only after that file exists;
 *  - progress is the engine's own stage, never a made-up percentage;
 *  - cancelling stops the engine and removes partial output; nothing is uploaded at any point;
 *  - after an app restart an interrupted job is run again from the untouched recording, at most MAX_ATTEMPTS times, so a song that
 *    keeps killing the app (for instance by running out of memory) ends as a clear message instead of a loop;
 *  - a job is marked done only after the song file is checked to exist and to have content; a song whose file later goes missing is
 *    shown as failed so it can be made again, never as a finished song that cannot play;
 *  - there is no cloud fallback: when the engine cannot run, the person is told why.
 */
import { effectiveInstruments, OWN_VOICE_STYLES, RENDERED_INSTRUMENTS, styleById } from './bhajan-catalogue.ts';
import type { BhajanInfo } from './bhajan-generation.ts';
import type { JobPatch, JobStore } from './bhajan-job-repository.ts';
import type { LocalJob, ServerStatus } from './bhajan-jobs.ts';

export const STAGES = ['prepare', 'analyse', 'melody', 'instruments', 'accompaniment', 'mix', 'master', 'save'] as const;
export const STAGE_COUNT = STAGES.length;

/** The shared job table uses the server's status words; on-device stages map onto them so every screen reads one model. */
export const STATUS_OF_STAGE: readonly ServerStatus[] = [
  'PROCESSING_VOCALS', 'PROCESSING_VOCALS', 'PROCESSING_VOCALS', 'GENERATING_ACCOMPANIMENT',
  'GENERATING_ACCOMPANIMENT', 'MIXING', 'MASTERING', 'VALIDATING',
];

export interface NativeGenerateOptions {
  jobId: string; inputPath: string; outputPath: string; styleId: string; instruments: string[];
  rhythm: 'free' | 'keherwa' | 'dadra' | 'sankirtan'; density: 'sparse' | 'medium' | 'full'; enhancement: 0 | 1 | 2;
  /** The person's own choice of Sa (pitch class 0..11); omitted = the engine estimates it. */
  tonicPc?: number;
}
export interface NativeGenerateResult { outputPath: string; bytes: number; durationMs: number; reportJson: string; lightweight: boolean }
export interface NativeEngine {
  generate(o: NativeGenerateOptions): Promise<NativeGenerateResult>;
  cancel(jobId: string): void;
  onProgress(cb: (e: { jobId: string; stage: number; fraction: number }) => void): { remove(): void };
}

export interface LocalGenerationEnv {
  readonly store: JobStore;
  readonly bhajan: (ownerId: string, id: string) => Promise<BhajanInfo | null>;
  /** null when the engine is missing from this build (an older app build): the person is asked to update, never sent to a server. */
  readonly native: NativeEngine | null;
  readonly files: {
    sourceUri(ownerId: string, fileName: string): string | null;
    /** Where the finished song will be written (inside the app's private folder). */
    target(ownerId: string, jobId: string): { uri: string; fileName: string } | null;
    remove(ownerId: string, fileName: string): void;
    /** Size in bytes of a stored file, 0 when it is missing. */
    size(ownerId: string, fileName: string): number;
  };
  readonly uuid: () => string;
  readonly now: () => string;
  readonly log: { warn(message: string, error?: unknown): void; error(message: string, error?: unknown): void };
}

/** Starts of the engine for one job (the first plus restarts after the app was killed mid-song). */
export const MAX_ATTEMPTS = 3;
/** A real song is far bigger than this; anything smaller is an empty or truncated file. */
export const MIN_SONG_BYTES = 1024;

const ENHANCEMENT = { natural: 0, balanced: 1, studio: 2 } as const;
const OPEN = new Set<ServerStatus>(['QUEUED', 'PROCESSING_VOCALS', 'GENERATING_ACCOMPANIMENT', 'MIXING', 'MASTERING', 'VALIDATING']);

/** Instruments the engine can really play, in the order the style lists them. Nothing unsupported is ever requested. */
export const renderable = (list: readonly string[]): string[] => list.filter((i) => (RENDERED_INSTRUMENTS as readonly string[]).includes(i));

export function createLocalGenerationEngine(env: LocalGenerationEnv) {
  const log = env.log;
  const running = new Set<string>();
  const userCancelled = new Set<string>();
  const progress = new Map<string, number>();
  const stages = new Map<string, number>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const patch = async (job: LocalJob, p: JobPatch) => {
    await env.store.update(job.ownerId, job.id, p, env.now());
    emit();
  };

  async function run(ownerId: string, jobId: string): Promise<void> {
    if (running.has(jobId)) return;
    running.add(jobId);
    try {
      const job = await env.store.get(ownerId, jobId);
      if (!job || job.phase === 'DONE' || job.engine !== 'device') return;
      const fail = (code: string) => patch(job, { status: 'FAILED', phase: 'DONE', errorCode: code, stage: null });
      if (!env.native) return void (await fail('engine_missing'));
      if (job.attempts >= MAX_ATTEMPTS) return void (await fail('interrupted'));
      const b = await env.bhajan(ownerId, job.bhajanId);
      const source = b ? env.files.sourceUri(ownerId, b.fileName) : null;
      const target = env.files.target(ownerId, job.id);
      if (!b || !source || !target) return void (await fail('other'));
      // Older drafts may carry a style that is no longer offered for this mode: use the plain Braj style rather than guess.
      const styleId = OWN_VOICE_STYLES.includes(b.settings.styleId) ? b.settings.styleId : 'braj';
      const style = styleById(styleId);
      const sub = env.native.onProgress((e) => {
        if (e.jobId !== job.id) return;
        const prev = stages.get(job.id);
        progress.set(job.id, (e.stage + e.fraction) / STAGE_COUNT);
        if (prev !== e.stage) {
          stages.set(job.id, e.stage);
          void patch(job, { stage: e.stage, status: STATUS_OF_STAGE[e.stage] ?? 'PROCESSING_VOCALS' });
        } else emit();
      });
      // The attempt is recorded BEFORE the engine starts, so a kill during the song still counts.
      await patch(job, { status: 'PROCESSING_VOCALS', stage: 0, errorCode: null, attempts: job.attempts + 1 });
      try {
        // Stop pressed while the job was being set up: nothing has started, so there is nothing to stop.
        if (userCancelled.has(job.id)) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        const r = await env.native.generate({
          jobId: job.id, inputPath: source, outputPath: target.uri, styleId: styleId,
          instruments: renderable(effectiveInstruments(b.settings)),
          rhythm: style?.rhythm === 'teen' || style?.rhythm === undefined ? 'keherwa' : style.rhythm,
          density: style?.density ?? 'medium', enhancement: ENHANCEMENT[b.settings.enhancement],
          ...(b.settings.tonicPc !== undefined ? { tonicPc: b.settings.tonicPc } : {}),
        });
        // Stop pressed just as it finished: honour it (the new song is discarded, the recording is untouched).
        if (userCancelled.has(job.id)) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        if (env.files.size(ownerId, target.fileName) < MIN_SONG_BYTES) throw Object.assign(new Error('empty song file'), { code: 'save_failed' });
        let version: string | null = null;
        try { version = (JSON.parse(r.reportJson) as { engine?: string }).engine ?? null; } catch { /* report is informational */ }
        await patch(job, { status: 'COMPLETED', phase: 'DONE', outputFile: target.fileName, outputMs: r.durationMs, isAi: false, errorCode: null, stage: null, engineVersion: version, reportJson: r.reportJson });
        await prune(ownerId, job);
      } catch (e) {
        env.files.remove(ownerId, target.fileName);   // never leave a partial song behind
        const code = (e as { code?: string })?.code ?? 'other';
        if (code === 'cancelled' || userCancelled.has(job.id)) await patch(job, { status: 'CANCELLED', phase: 'DONE', errorCode: null, stage: null });
        else {
          log.warn('on-device generation failed', e);
          await fail(code);
        }
      } finally {
        sub.remove();
      }
    } catch (e) {
      log.error('on-device generation loop crashed', e);
    } finally {
      running.delete(jobId);
      progress.delete(jobId);
      stages.delete(jobId);
      userCancelled.delete(jobId);
      emit();
    }
  }

  /** A new song replaces the older songs of this bhajan; the original recording is never touched. */
  async function prune(ownerId: string, keep: LocalJob): Promise<void> {
    for (const j of await env.store.listForBhajan(ownerId, keep.bhajanId)) {
      if (j.id !== keep.id && j.engine === 'device' && j.outputFile) {
        env.files.remove(ownerId, j.outputFile);
        await env.store.update(ownerId, j.id, { outputFile: null }, env.now());
      }
    }
  }

  async function start(ownerId: string, bhajanId: string): Promise<string> {
    const existing = (await env.store.listForBhajan(ownerId, bhajanId)).find((j) => j.engine === 'device' && j.phase !== 'DONE');
    if (existing) {
      void run(ownerId, existing.id);
      return existing.id;
    }
    const id = env.uuid();
    await env.store.insert({ id, ownerId, bhajanId, mode: 'own_voice', idempotencyKey: `local-${id}`, engine: 'device' }, env.now());
    emit();
    void run(ownerId, id);
    return id;
  }

  return {
    available: (): boolean => env.native !== null,
    onChange(l: () => void): () => void {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    /** 0..1 over the eight real stages (stage index plus the engine's own fraction of that stage). */
    progressOf: (jobId: string): number | undefined => progress.get(jobId),
    start,

    /** Picks up jobs an app restart interrupted: they run again from the untouched recording. */
    async resume(ownerId: string): Promise<void> {
      for (const j of await env.store.listOpen(ownerId)) if (j.engine === 'device' && OPEN.has(j.status)) void run(ownerId, j.id);
    },

    /**
     * Finished songs whose file has gone missing or empty (storage cleared, a failed save) are shown as failed so the person can
     * make the song again; a song that cannot play is never presented as done. The original recording is not involved.
     */
    async reconcile(ownerId: string, bhajanId: string): Promise<void> {
      for (const j of await env.store.listForBhajan(ownerId, bhajanId)) {
        if (j.engine !== 'device' || j.status !== 'COMPLETED' || !j.outputFile) continue;
        if (env.files.size(ownerId, j.outputFile) >= MIN_SONG_BYTES) continue;
        env.files.remove(ownerId, j.outputFile);
        await patch(j, { status: 'FAILED', phase: 'DONE', errorCode: 'output_missing', outputFile: null, stage: null });
      }
    },

    async retry(ownerId: string, jobId: string): Promise<string | null> {
      const j = await env.store.get(ownerId, jobId);
      return j ? start(ownerId, j.bhajanId) : null;
    },

    async cancel(ownerId: string, jobId: string): Promise<void> {
      const j = await env.store.get(ownerId, jobId);
      if (!j || j.phase === 'DONE') return;
      userCancelled.add(jobId);
      if (running.has(jobId)) env.native?.cancel(jobId);
      else await patch(j, { status: 'CANCELLED', phase: 'DONE', errorCode: null, stage: null });
    },

    async dismiss(ownerId: string, jobId: string): Promise<void> {
      const j = await env.store.get(ownerId, jobId);
      if (j && j.phase !== 'DONE' && !running.has(jobId)) await patch(j, { status: 'CANCELLED', phase: 'DONE', errorCode: null, stage: null });
    },
  };
}

export type LocalGenerationEngine = ReturnType<typeof createLocalGenerationEngine>;
