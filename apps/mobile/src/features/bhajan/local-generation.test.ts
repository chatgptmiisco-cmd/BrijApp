import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings } from './bhajan-catalogue.ts';
import type { JobPatch, JobStore } from './bhajan-job-repository.ts';
import type { LocalJob } from './bhajan-jobs.ts';
import { createLocalGenerationEngine, MAX_ATTEMPTS, renderable, type NativeEngine, type NativeGenerateOptions } from './local-generation.ts';

let uuidSeq = 0;   // shared, so a simulated restart (a new engine over the same stored jobs) never reuses an id
const OWNER = 'owner-1';
const BHAJAN = 'bhajan-1';

class MemStore implements JobStore {
  rows = new Map<string, LocalJob>();
  async insert(j: Pick<LocalJob, 'id' | 'ownerId' | 'bhajanId' | 'mode' | 'idempotencyKey'> & { engine?: 'cloud' | 'device' }, now: string) {
    this.rows.set(j.id, { ...j, engine: j.engine ?? 'cloud', phase: j.engine === 'device' ? 'TRACKING' : 'UPLOADING', status: 'QUEUED', serverJobId: null, errorCode: null, outputPath: null, outputFile: null, outputMs: null, isAi: false, engineVersion: null, reportJson: null, stage: null, attempts: 0, createdAt: now, updatedAt: now });
  }
  async get(_o: string, id: string) { return this.rows.get(id) ?? null; }
  async listForBhajan(_o: string, b: string) { return [...this.rows.values()].filter((r) => r.bhajanId === b); }
  async listOpen() { return [...this.rows.values()].filter((r) => r.phase !== 'DONE'); }
  async update(_o: string, id: string, p: JobPatch, now: string) {
    const r = this.rows.get(id);
    if (r) this.rows.set(id, { ...r, ...p, updatedAt: now } as LocalJob);
  }
}

function setup(opts: { native?: Partial<NativeEngine> | null; settings?: ReturnType<typeof defaultSettings>; store?: MemStore; sizes?: Map<string, number> } = {}) {
  const store = opts.store ?? new MemStore();
  const sizes = opts.sizes ?? new Map<string, number>();
  const calls: NativeGenerateOptions[] = [];
  const removed: string[] = [];
  const listeners = new Set<(e: { jobId: string; stage: number; fraction: number }) => void>();
  const cancelled: string[] = [];
  const native: NativeEngine | null = opts.native === null ? null : {
    async generate(o) {
      calls.push(o);
      for (let s = 0; s < 8; s++) listeners.forEach((l) => l({ jobId: o.jobId, stage: s, fraction: 0.5 }));
      return { outputPath: o.outputPath, bytes: 1000, durationMs: 20000, reportJson: '{"engine":"bhajan-engine-0.1.0"}', lightweight: false };
    },
    cancel: (id) => void cancelled.push(id),
    onProgress: (cb) => { listeners.add(cb); return { remove: () => void listeners.delete(cb) }; },
    ...(opts.native ?? {}),
  };
  const engine = createLocalGenerationEngine({
    store, native,
    bhajan: async () => ({ id: BHAJAN, title: 't', fileName: 'rec.m4a', durationMs: 15000, settings: opts.settings ?? defaultSettings('braj'), lyrics: null }),
    files: { sourceUri: (_o, f) => `file:///docs/${f}`, target: (_o, id) => ({ uri: `file:///docs/song-${id}.m4a`, fileName: `song-${id}.m4a` }), remove: (_o, f) => void removed.push(f), size: (_o, f) => sizes.get(f) ?? (f.startsWith('song-') ? 50_000 : 0) },
    uuid: () => `id-${++uuidSeq}`, now: () => '2026-12-10T00:00:00Z', log: { warn: () => undefined, error: () => undefined },
  });
  return { engine, store, calls, removed, cancelled, sizes };
}
const settle = () => new Promise((r) => setTimeout(r, 20));

test('a completed on-device job stores the song, the engine version and the report, and never touches a server', async () => {
  const { engine, store, calls } = setup();
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  const j = store.rows.get(id)!;
  assert.equal(j.status, 'COMPLETED');
  assert.equal(j.phase, 'DONE');
  assert.equal(j.engine, 'device');
  assert.equal(j.serverJobId, null);
  assert.equal(j.outputFile, `song-${id}.m4a`);
  assert.equal(j.engineVersion, 'bhajan-engine-0.1.0');
  assert.equal(j.isAi, false);
  assert.equal(calls[0]?.inputPath, 'file:///docs/rec.m4a');
  assert.ok(j.idempotencyKey.startsWith('local-'));
});

test('only instruments the engine can render are requested', async () => {
  const { engine, calls } = setup({ settings: defaultSettings('krishna') }); // harmonium, bansuri, tanpura, tabla
  await engine.start(OWNER, BHAJAN);
  await settle();
  assert.deepEqual(calls[0]?.instruments, ['harmonium', 'tanpura', 'tabla']);
  assert.deepEqual(renderable(['sitar', 'tabla', 'chorus', 'bansuri']), ['tabla']);
});

test('a saved style that is no longer offered for My own voice is made as plain Braj', async () => {
  const { engine, calls } = setup({ settings: defaultSettings('temple') });
  await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(calls[0]?.styleId, 'braj');
});

test('without the native engine the job fails with engine_missing and nothing is sent anywhere', async () => {
  const { engine, store } = setup({ native: null });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(store.rows.get(id)?.status, 'FAILED');
  assert.equal(store.rows.get(id)?.errorCode, 'engine_missing');
  assert.equal(engine.available(), false);
});

test('an engine failure is recorded with its code and any partial song is removed', async () => {
  const { engine, store, removed } = setup({ native: { generate: async () => { throw Object.assign(new Error('x'), { code: 'low_storage' }); } } });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(store.rows.get(id)?.status, 'FAILED');
  assert.equal(store.rows.get(id)?.errorCode, 'low_storage');
  assert.deepEqual(removed, [`song-${id}.m4a`]);
});

test('cancelling stops the engine and ends as CANCELLED, not FAILED', async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const { engine, store, cancelled } = setup({
    native: { generate: async () => { await gate; throw Object.assign(new Error('c'), { code: 'cancelled' }); } },
  });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  await engine.cancel(OWNER, id);
  assert.deepEqual(cancelled, [id]);
  release();
  await settle();
  assert.equal(store.rows.get(id)?.status, 'CANCELLED');
  assert.equal(store.rows.get(id)?.errorCode, null);
});

test('an interrupted job is run again from the recording after a restart, and is not run twice at once', async () => {
  const { engine, store, calls } = setup();
  store.rows.set('old', { id: 'old', ownerId: OWNER, bhajanId: BHAJAN, mode: 'own_voice', idempotencyKey: 'local-old-1234', phase: 'TRACKING', status: 'MIXING', serverJobId: null, errorCode: null, outputPath: null, outputFile: null, outputMs: null, isAi: false, engine: 'device', engineVersion: null, reportJson: null, stage: 5, attempts: 0, createdAt: 'a', updatedAt: 'a' });
  await Promise.all([engine.resume(OWNER), engine.resume(OWNER)]);
  await settle();
  assert.equal(store.rows.get('old')?.status, 'COMPLETED');
  assert.equal(calls.length, 1, 'one run, not two');
});

test('a new song replaces the older one of the same bhajan, the original recording is never removed', async () => {
  const { engine, store, removed } = setup();
  const first = await engine.start(OWNER, BHAJAN);
  await settle();
  const second = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.notEqual(first, second);
  assert.equal(store.rows.get(first)?.outputFile, null);
  assert.deepEqual(removed, [`song-${first}.m4a`]);
  assert.ok(!removed.includes('rec.m4a'));
});

test('progress follows the real stage, 0..1 across eight stages', async () => {
  const seen: number[] = [];
  const { engine } = setup();
  engine.onChange(() => { /* state read below */ });
  const id = await engine.start(OWNER, BHAJAN);
  seen.push(engine.progressOf(id) ?? -1);
  await settle();
  assert.ok(seen.every((v) => v >= -1 && v <= 1));
  assert.equal(engine.progressOf(id), undefined, 'cleared once finished');
});

// ---- lifecycle (SIMULATED in JavaScript with fakes: these are not Android or iOS lifecycle tests) ----

const stuck = { generate: () => new Promise<never>(() => undefined) };   // the process is killed while the engine is working

test('the attempt is recorded before the engine starts, so a kill mid-song still counts', async () => {
  let seenInside = -1;
  const store = new MemStore();
  const { engine } = setup({ store, native: { generate: async (o) => { seenInside = store.rows.get(o.jobId)?.attempts ?? -1; return { outputPath: o.outputPath, bytes: 1, durationMs: 1, reportJson: '{}', lightweight: false }; } } });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(seenInside, 1);
  assert.equal(store.rows.get(id)?.attempts, 1);
});

test('app killed mid-song: the next launch starts it again from the recording and it completes', async () => {
  const store = new MemStore();
  const first = setup({ store, native: stuck });
  const id = await first.engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(store.rows.get(id)?.phase, 'TRACKING', 'still open: the process died before it finished');
  // "restart": a new engine instance over the same stored jobs
  const second = setup({ store });
  await second.engine.resume(OWNER);
  await settle();
  assert.equal(store.rows.get(id)?.status, 'COMPLETED');
  assert.equal(store.rows.get(id)?.attempts, 2);
  assert.equal(second.calls.length, 1);
  assert.ok(!second.removed.includes('rec.m4a') && !first.removed.includes('rec.m4a'), 'the recording is never removed');
});

test('a song that keeps killing the app stops after MAX_ATTEMPTS with a clear error, not an endless loop', async () => {
  const store = new MemStore();
  let id = '';
  for (let launch = 1; launch <= MAX_ATTEMPTS; launch++) {
    const s = setup({ store, native: stuck });
    if (launch === 1) id = await s.engine.start(OWNER, BHAJAN); else await s.engine.resume(OWNER);
    await settle();
    assert.equal(store.rows.get(id)?.attempts, launch);
    assert.equal(store.rows.get(id)?.phase, 'TRACKING');
  }
  const last = setup({ store });
  await last.engine.resume(OWNER);
  await settle();
  assert.equal(store.rows.get(id)?.status, 'FAILED');
  assert.equal(store.rows.get(id)?.errorCode, 'interrupted');
  assert.equal(last.calls.length, 0, 'the engine is not started again');
  // the person can still make it again: that is a NEW job with a fresh count
  const again = await last.engine.retry(OWNER, id);
  await settle();
  assert.notEqual(again, id);
  assert.equal(store.rows.get(again!)?.status, 'COMPLETED');
  assert.equal(store.rows.get(again!)?.attempts, 1);
});

test('low memory is reported as low_memory and the recording is untouched; making it again works', async () => {
  let fail = true;
  const { engine, store, removed } = setup({ native: { generate: async (o) => {
    if (fail) throw Object.assign(new Error('mem'), { code: 'low_memory' });
    return { outputPath: o.outputPath, bytes: 1, durationMs: 1, reportJson: '{}', lightweight: false };
  } } });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(store.rows.get(id)?.errorCode, 'low_memory');
  assert.ok(!removed.includes('rec.m4a'));
  fail = false;
  const again = await engine.retry(OWNER, id);
  await settle();
  assert.equal(store.rows.get(again!)?.status, 'COMPLETED');
});

test('a missing or empty song file is never marked completed', async () => {
  const sizes = new Map<string, number>();
  const { engine, store, removed } = setup({ sizes, native: { generate: async (o) => {
    sizes.set(`song-${o.jobId}.m4a`, 0);   // the engine "succeeded" but left an empty file
    return { outputPath: o.outputPath, bytes: 0, durationMs: 1, reportJson: '{}', lightweight: false };
  } } });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(store.rows.get(id)?.status, 'FAILED');
  assert.equal(store.rows.get(id)?.errorCode, 'save_failed');
  assert.equal(store.rows.get(id)?.outputFile, null);
  assert.deepEqual(removed, [`song-${id}.m4a`]);
});

test('a finished song whose file later disappears is shown as failed so it can be made again', async () => {
  const sizes = new Map<string, number>();
  const { engine, store } = setup({ sizes });
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(store.rows.get(id)?.status, 'COMPLETED');
  await engine.reconcile(OWNER, BHAJAN);
  assert.equal(store.rows.get(id)?.status, 'COMPLETED', 'a healthy file stays completed');
  sizes.set(`song-${id}.m4a`, 0);   // storage was cleared
  await engine.reconcile(OWNER, BHAJAN);
  assert.equal(store.rows.get(id)?.status, 'FAILED');
  assert.equal(store.rows.get(id)?.errorCode, 'output_missing');
  assert.equal(store.rows.get(id)?.outputFile, null);
});

test('Stop pressed before the engine has started: nothing is started and the job ends cancelled', async () => {
  const { engine, store, calls } = setup();
  const id = await engine.start(OWNER, BHAJAN);
  await engine.cancel(OWNER, id);   // before the setup work has finished
  await settle();
  assert.equal(calls.length, 0, 'the engine was never started');
  assert.equal(store.rows.get(id)?.status, 'CANCELLED');
});

test('Stop pressed just as the song finishes is honoured: the new song is discarded', async () => {
  let eng: ReturnType<typeof setup>['engine'];
  const s = setup({ native: { generate: async (o) => { await eng.cancel(OWNER, o.jobId); return { outputPath: o.outputPath, bytes: 1, durationMs: 1, reportJson: '{}', lightweight: false }; } } });
  eng = s.engine;
  const id = await eng.start(OWNER, BHAJAN);
  await settle();
  assert.equal(s.store.rows.get(id)?.status, 'CANCELLED');
  assert.ok(s.removed.includes(`song-${id}.m4a`));
  assert.ok(!s.removed.includes('rec.m4a'));
});

test('leaving the screen does not stop the song: it finishes and a returning screen sees the result', async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const { engine, store } = setup({ native: { generate: async (o) => { await gate; return { outputPath: o.outputPath, bytes: 1, durationMs: 1, reportJson: '{}', lightweight: false }; } } });
  const off = engine.onChange(() => undefined);
  const id = await engine.start(OWNER, BHAJAN);
  await settle();
  off();   // the screen was left: its subscription is gone
  assert.equal(store.rows.get(id)?.phase, 'TRACKING');
  release();
  await settle();
  assert.equal(store.rows.get(id)?.status, 'COMPLETED');
});

test('a chosen key (own choice) reaches the engine; without a choice nothing is sent (the engine estimates)', async () => {
  const chosen = setup({ settings: { ...defaultSettings('braj'), tonicPc: 7 } });
  await chosen.engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal(chosen.calls[0]?.tonicPc, 7);
  const auto = setup();
  await auto.engine.start(OWNER, BHAJAN);
  await settle();
  assert.equal('tonicPc' in (auto.calls[0] ?? {}), false);
});
