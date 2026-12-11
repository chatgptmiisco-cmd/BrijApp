import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings } from './bhajan-catalogue.ts';
import { CloudError, type BhajanCloud, type GenerateRequest, type ServerJob } from './bhajan-cloud-types.ts';
import { createGenerationEngine, type BhajanInfo } from './bhajan-generation.ts';
import type { JobPatch, JobStore } from './bhajan-job-repository.ts';
import { isRetryable, modeAvailability, parseServerStatus, uploadFormatOf, viewOf, type LocalJob, type ServerStatus } from './bhajan-jobs.ts';

const OWNER = 'owner-1';
const USER = '11111111-1111-4111-8111-111111111111';
const BHAJAN = '22222222-2222-4222-8222-222222222222';

class MemStore implements JobStore {
  rows = new Map<string, LocalJob>();
  async insert(j: Pick<LocalJob, 'id' | 'ownerId' | 'bhajanId' | 'mode' | 'idempotencyKey'>, now: string) {
    this.rows.set(j.id, { ...j, phase: 'UPLOADING', status: 'QUEUED', serverJobId: null, errorCode: null, outputPath: null, outputFile: null, outputMs: null, isAi: false, engine: 'cloud', engineVersion: null, reportJson: null, stage: null, attempts: 0, createdAt: now, updatedAt: now });
  }
  async get(_o: string, id: string) { return this.rows.get(id) ?? null; }
  async listForBhajan(_o: string, b: string) { return [...this.rows.values()].filter((r) => r.bhajanId === b); }
  async listOpen() { return [...this.rows.values()].filter((r) => r.phase !== 'DONE'); }
  async update(_o: string, id: string, p: JobPatch, now: string) {
    const r = this.rows.get(id);
    if (r) this.rows.set(id, { ...r, ...(p as Partial<LocalJob>), updatedAt: now });
  }
}

class FakeCloud implements BhajanCloud {
  user: string | null = USER;
  uploads: string[] = [];
  requests: GenerateRequest[] = [];
  cancelled: string[] = [];
  uploadFailures: string[] = [];
  generateError: string | null = null;
  script: ServerStatus[] = ['QUEUED', 'PROCESSING_VOCALS', 'MIXING', 'COMPLETED'];
  fetchFailures = 0;
  fetchCalls = 0;
  output: { storagePath: string; durationMs: number; isAi: boolean } | null = { storagePath: `${USER}/${BHAJAN}/j-a1.mp3`, durationMs: 53000, isAi: false };
  push: ((j: ServerJob) => void) | null = null;
  cancelResult: string | null = 'CANCEL_REQUESTED';
  async userId() { return this.user; }
  async isAllowed() { return true; }
  async recordConsent() { /* recorded */ }
  async upload(path: string, bytes: ArrayBuffer, _ct: string, onProgress: (f: number) => void) {
    const failure = this.uploadFailures.shift();
    if (failure) throw new CloudError(failure);
    onProgress(0.5);
    onProgress(1);
    this.uploads.push(`${path}:${bytes.byteLength}`);
  }
  async generate(req: GenerateRequest) {
    if (this.generateError) throw new CloudError(this.generateError);
    this.requests.push(req);
    return { jobId: '33333333-3333-4333-8333-333333333333', dispatched: true };
  }
  async fetchJob(): Promise<ServerJob | null> {
    this.fetchCalls++;
    if (this.fetchFailures > 0) { this.fetchFailures--; throw new CloudError('network'); }
    const status: ServerStatus = this.cancelled.length ? 'CANCELLED' : (this.script[Math.min(this.fetchCalls - 1, this.script.length - 1)] ?? 'COMPLETED');
    return { id: '33333333-3333-4333-8333-333333333333', status, errorCategory: status === 'FAILED' ? 'provider_error' : null };
  }
  async fetchOutput() { return this.output; }
  async signedUrl(path: string) { return `https://example.invalid/${path}?token=x`; }
  async cancel(id: string) { this.cancelled.push(id); return this.cancelResult; }
  subscribe(_id: string, on: (j: ServerJob) => void) { this.push = on; return () => { this.push = null; }; }
}

function setup(over: { bhajan?: Partial<BhajanInfo>; cloud?: FakeCloud; store?: MemStore } = {}) {
  const cloud = over.cloud ?? new FakeCloud();
  const store = over.store ?? new MemStore();
  const saved: string[] = [];
  let n = 0;
  const bhajan: BhajanInfo = { id: BHAJAN, title: 'Radhe', fileName: `${BHAJAN}.m4a`, durationMs: 50000, settings: defaultSettings(), lyrics: null, ...over.bhajan };
  const engine = createGenerationEngine({
    cloud, store,
    bhajan: async () => bhajan,
    files: { read: async () => new ArrayBuffer(2048), saveOutput: async (_o, id) => { saved.push(id); return `${id}.mp3`; } },
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    now: () => '2026-12-10T10:00:00Z',
    sleep: () => new Promise<void>((r) => setTimeout(r, 2)),
    language: () => 'hi',
    log: { warn: () => undefined, error: (m, e) => { throw new Error(`unexpected error log: ${m} ${String(e)}`); } },
  });
  return { cloud, store, engine, saved };
}

async function settle(store: MemStore, id: string, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const j = store.rows.get(id);
    if (j && (j.phase === 'DONE' || j.errorCode)) return j;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('job did not settle: ' + JSON.stringify(store.rows.get(id)));
}

test('Mode A end to end: upload to the private path, one request, follow to the finished song, copy it to the phone', async () => {
  const { cloud, store, engine, saved } = setup();
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  const j = await settle(store, id);
  assert.deepEqual(cloud.uploads, [`${USER}/${BHAJAN}/source.m4a:2048`]);
  assert.equal(cloud.requests.length, 1);
  assert.equal(cloud.requests[0]?.mode, 'own_voice');
  assert.equal(cloud.requests[0]?.recording.path, `${USER}/${BHAJAN}/source.m4a`);
  assert.equal(cloud.requests[0]?.lyrics, undefined, 'Mode A sends no lyrics');
  assert.equal(j.phase, 'DONE');
  assert.equal(j.status, 'COMPLETED');
  assert.equal(j.outputFile, `${id}.mp3`);
  assert.equal(j.outputMs, 53000);
  assert.deepEqual(saved, [id]);
  assert.equal(viewOf(j), 'done');
});

test('starting twice for the same bhajan and mode never makes a second request', async () => {
  const { cloud, store, engine } = setup();
  const a = await engine.start(OWNER, BHAJAN, 'own_voice');
  const b = await engine.start(OWNER, BHAJAN, 'own_voice');
  assert.equal(a, b);
  await settle(store, a);
  assert.equal(cloud.requests.length, 1);
});

test('restart recovery: a job saved before the crash resumes with the SAME idempotency key', async () => {
  const store = new MemStore();
  const first = setup({ store });
  first.cloud.generateError = 'network'; // the request never reached the server before the "crash"
  const id = await first.engine.start(OWNER, BHAJAN, 'own_voice');
  const stuck = await settle(store, id);
  assert.equal(stuck.phase, 'SUBMITTING');
  const key = stuck.idempotencyKey;
  // new process: fresh engine, fresh cloud, same database
  const second = setup({ store });
  await second.engine.resume(OWNER); // errored jobs wait for the person
  assert.equal(second.cloud.requests.length, 0);
  assert.equal(await second.engine.retry(OWNER, id), id);
  const done = await settle(store, id);
  assert.equal(done.status, 'COMPLETED');
  assert.equal(second.cloud.requests[0]?.idempotencyKey, key);
});

test('restart while tracking: resume follows the server job without a new request', async () => {
  const store = new MemStore();
  store.rows.set('x', { id: 'x', ownerId: OWNER, bhajanId: BHAJAN, mode: 'own_voice', idempotencyKey: 'k-12345678', phase: 'TRACKING', status: 'MIXING', serverJobId: '33333333-3333-4333-8333-333333333333', errorCode: null, outputPath: null, outputFile: null, outputMs: null, isAi: false, engine: 'cloud', engineVersion: null, reportJson: null, stage: null, attempts: 0, createdAt: 'a', updatedAt: 'a' });
  const { cloud, engine } = setup({ store });
  await engine.resume(OWNER);
  const j = await settle(store, 'x');
  assert.equal(j.status, 'COMPLETED');
  assert.equal(cloud.requests.length, 0);
  assert.equal(cloud.uploads.length, 0);
});

test('a network failure on upload keeps the job; Try again continues it and finishes', async () => {
  const { cloud, store, engine } = setup();
  cloud.uploadFailures = ['network'];
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  const failed = await settle(store, id);
  assert.equal(failed.errorCode, 'network');
  assert.equal(viewOf(failed), 'failed');
  assert.equal(isRetryable(failed.errorCode), true);
  assert.equal(await engine.retry(OWNER, id), id);
  assert.equal((await settle(store, id)).status, 'COMPLETED');
  assert.equal(cloud.requests.length, 1);
});

test('permanent refusals explain themselves and cannot be retried into a loop', async () => {
  for (const code of ['daily_limit', 'not_enabled', 'mode_disabled', 'consent_or_ownership']) {
    const { cloud, store, engine } = setup();
    cloud.generateError = code;
    const id = await engine.start(OWNER, BHAJAN, 'own_voice');
    const j = await settle(store, id);
    assert.equal(j.errorCode, code);
    assert.equal(await engine.retry(OWNER, id), null, code);
  }
});

test('signed out: nothing is uploaded', async () => {
  const { cloud, store, engine } = setup();
  cloud.user = null;
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  assert.equal((await settle(store, id)).errorCode, 'not_signed_in');
  assert.equal(cloud.uploads.length, 0);
});

test('an unsupported file type is refused before any upload', async () => {
  const { cloud, store, engine } = setup({ bhajan: { fileName: `${BHAJAN}.caf` } });
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  assert.equal((await settle(store, id)).errorCode, 'unsupported_format');
  assert.equal(cloud.uploads.length, 0);
});

test('cancel before the server has the job costs nothing and sends no request', async () => {
  const { cloud, store, engine } = setup();
  cloud.uploadFailures = ['network'];
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  await settle(store, id);
  await engine.cancel(OWNER, id);
  const j = store.rows.get(id)!;
  assert.equal(j.status, 'CANCELLED');
  assert.equal(j.phase, 'DONE');
  assert.equal(cloud.requests.length, 0);
  assert.equal(cloud.cancelled.length, 0);
});

test('cancel after the server accepted it asks the server to stop and ends CANCELLED', async () => {
  const { cloud, store, engine } = setup();
  cloud.script = ['PROCESSING_VOCALS']; // stays working until the cancel reaches the server
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  for (let i = 0; i < 400 && store.rows.get(id)?.phase !== 'TRACKING'; i++) await new Promise((r) => setTimeout(r, 5));
  await engine.cancel(OWNER, id);
  assert.deepEqual(cloud.cancelled, ['33333333-3333-4333-8333-333333333333']);
  const j = await settle(store, id);
  assert.equal(j.status, 'CANCELLED');
  assert.equal(j.outputFile, null);
});

test('Realtime push finishes a job even though polling is idle', async () => {
  const store = new MemStore();
  const cloud = new FakeCloud();
  const sleeper = new Promise<void>(() => undefined); // polling never wakes on its own
  let n = 0;
  const engine = createGenerationEngine({
    cloud, store,
    bhajan: async () => ({ id: BHAJAN, title: 't', fileName: `${BHAJAN}.m4a`, durationMs: 5000, settings: defaultSettings(), lyrics: null }),
    files: { read: async () => new ArrayBuffer(8), saveOutput: async (_o, id) => `${id}.mp3` },
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, now: () => 'now',
    sleep: () => (cloud.fetchCalls >= 1 ? sleeper : Promise.resolve()), language: () => 'hi',
    log: { warn: () => undefined, error: () => undefined },
  });
  cloud.script = ['QUEUED'];
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  for (let i = 0; i < 400 && !cloud.push; i++) await new Promise((r) => setTimeout(r, 5));
  cloud.push?.({ id: '33333333-3333-4333-8333-333333333333', status: 'COMPLETED', errorCategory: null });
  assert.equal((await settle(store, id)).status, 'COMPLETED');
});

test('flaky network while following a job never fails it', async () => {
  const { cloud, store, engine } = setup();
  cloud.fetchFailures = 3;
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  assert.equal((await settle(store, id)).status, 'COMPLETED');
});

test('a worker failure is reported with its category and can be retried as a new request', async () => {
  const { cloud, store, engine } = setup();
  cloud.script = ['PROCESSING_VOCALS', 'FAILED'];
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  const j = await settle(store, id);
  assert.equal(j.status, 'FAILED');
  assert.equal(j.errorCode, 'provider_error');
  assert.equal(viewOf(j), 'failed');
  cloud.script = ['COMPLETED'];
  cloud.fetchCalls = 0;
  const again = await engine.retry(OWNER, id);
  assert.notEqual(again, id);
  assert.equal((await settle(store, again!)).status, 'COMPLETED');
  assert.notEqual(cloud.requests[0]?.idempotencyKey, cloud.requests[1]?.idempotencyKey);
});

test('Mode B needs the lyrics and sends them with the request', async () => {
  const none = setup();
  const a = await none.engine.start(OWNER, BHAJAN, 'ai_voice');
  assert.equal((await settle(none.store, a)).errorCode, 'lyrics_required');
  assert.equal(none.cloud.requests.length, 0);

  const withLyrics = setup({ bhajan: { lyrics: 'राधे राधे' } });
  const b = await withLyrics.engine.start(OWNER, BHAJAN, 'ai_voice');
  await settle(withLyrics.store, b);
  assert.deepEqual(withLyrics.cloud.requests[0]?.lyrics, { body: 'राधे राधे', language: 'hi' });
  assert.equal(withLyrics.cloud.requests[0]?.params.voice, 'soft');
});

test('the finished song can be fetched again if the phone copy is missing', async () => {
  const { store, engine, saved, cloud } = setup();
  const id = await engine.start(OWNER, BHAJAN, 'own_voice');
  await settle(store, id);
  await store.update(OWNER, id, { outputFile: null }, 'now');
  assert.equal(await engine.ensureLocalOutput(OWNER, id), `${id}.mp3`);
  assert.equal(saved.length, 2);
  void cloud;
});

test('modes are independent and fail closed', () => {
  const on = { 'bhajan.mode_a': true, 'bhajan.mode_b': false };
  const base = { signedIn: true, allowed: true as boolean | undefined, buildAllows: true };
  assert.equal(modeAvailability({ mode: 'own_voice', flags: on, ...base }), 'available');
  assert.equal(modeAvailability({ mode: 'ai_voice', flags: on, ...base }), 'off');
  assert.equal(modeAvailability({ mode: 'own_voice', flags: undefined, ...base }), 'unknown');
  assert.equal(modeAvailability({ mode: 'own_voice', flags: {}, ...base }), 'off');
  assert.equal(modeAvailability({ mode: 'own_voice', flags: on, ...base, signedIn: false }), 'needs_sign_in');
  assert.equal(modeAvailability({ mode: 'own_voice', flags: on, ...base, allowed: false }), 'not_enabled');
  assert.equal(modeAvailability({ mode: 'own_voice', flags: on, ...base, allowed: undefined }), 'unknown');
  assert.equal(modeAvailability({ mode: 'own_voice', flags: on, ...base, buildAllows: false }), 'off');
});

test('small rules: unknown server states never look like success; file types', () => {
  assert.equal(parseServerStatus('SOMETHING_NEW'), 'QUEUED');
  assert.equal(uploadFormatOf('a.M4A'), 'm4a');
  assert.equal(uploadFormatOf('a.caf'), null);
  assert.equal(uploadFormatOf('noext'), null);
});
