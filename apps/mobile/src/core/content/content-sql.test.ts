import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MIGRATIONS } from '../storage/migration-list.ts';
import { runMigrations } from '../storage/migrations.ts';
import type { MigrationDb, SqlExecutor } from '../storage/migrations.ts';
import { countContent, deleteContent, listChoices, listContent, saveContent, seedContentOnce, setChoice } from './content-sql.ts';
import { SEED_CONTENT } from './seed.ts';
import { validateContent } from './content-types.ts';

type Param = string | number | null;

async function setup() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const exec: SqlExecutor = {
    execAsync: async (sql) => void raw.exec(sql),
    runAsync: async (sql, ...p: Param[]) => raw.prepare(sql).run(...p),
    getAllAsync: async <T>(sql: string, ...p: Param[]) => raw.prepare(sql).all(...p) as T[],
  };
  const db: MigrationDb = {
    ...exec,
    withExclusiveTransactionAsync: async (task) => {
      raw.exec('BEGIN IMMEDIATE');
      try {
        await task(exec);
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  await runMigrations(db, MIGRATIONS);
  for (const o of ['o1', 'o2']) {
    raw.prepare('INSERT INTO local_owners (id, kind, created_at) VALUES (?, ?, ?)').run(o, 'guest', 'x');
  }
  return { raw, db };
}

test('the seed itself is valid, marked sample, invents no coordinates and no verified NGO', async () => {
  const ids = new Map<string, Set<string>>();
  for (const s of SEED_CONTENT) (ids.get(s.kind) ?? ids.set(s.kind, new Set()).get(s.kind)!).add(s.id);
  const existing = Object.fromEntries([...ids].map(([k, v]) => [k, v]));
  for (const s of SEED_CONTENT) {
    assert.deepEqual(validateContent(s.kind, s.data, existing), [], s.id);
    if (s.kind === 'place') {
      assert.ok(s.data.latitude === undefined && s.data.longitude === undefined, s.id);
      assert.equal(s.data.reviewed, false);
    }
    if (s.kind === 'ngo') assert.equal(s.data.verified, false);
  }
});

test('seeding happens once; deleted samples stay deleted', async () => {
  const { db } = await setup();
  assert.equal(await seedContentOnce(db, SEED_CONTENT, 'n'), true);
  const counts = await countContent(db);
  assert.equal(counts.story, 4);
  assert.ok(counts.place >= 10 && counts.community >= 1 && counts.event >= 1 && counts.ngo >= 1 && counts.campaign >= 1);
  assert.ok((await listContent(db, 'place')).every((p) => p.sample));
  assert.equal(await deleteContent(db, 'sample-place-nidhivan'), true);
  assert.equal(await seedContentOnce(db, SEED_CONTENT, 'later'), false);
  assert.equal((await listContent(db, 'place')).some((p) => p.id === 'sample-place-nidhivan'), false);
});

test('the owner can add, edit (becomes theirs) and delete; invalid input is refused', async () => {
  const { db } = await setup();
  await seedContentOnce(db, SEED_CONTENT, 'n');
  const bad = await saveContent(db, { id: 'p-new', kind: 'place', data: { region: '', name_en: '' } }, 't');
  assert.equal(bad.ok, false);
  assert.equal((await listContent(db, 'place')).some((p) => p.id === 'p-new'), false);

  const ok = await saveContent(db, { id: 'p-new', kind: 'place', data: { region: 'Barsana', name_en: 'My place', latitude: '27.6', longitude: '77.4' } }, 't');
  assert.deepEqual(ok, { ok: true });
  const mine = (await listContent(db, 'place')).find((p) => p.id === 'p-new')!;
  assert.equal(mine.sample, false);
  assert.equal(mine.data.latitude, 27.6);

  await saveContent(db, { id: 'sample-place-nidhivan', kind: 'place', data: { region: 'Vrindavan', name_en: 'Nidhivan (edited)' } }, 't2');
  const edited = (await listContent(db, 'place')).find((p) => p.id === 'sample-place-nidhivan')!;
  assert.equal(edited.sample, false, 'an edited sample becomes the owner’s own');
  assert.equal(edited.data.name_en, 'Nidhivan (edited)');

  assert.equal(await deleteContent(db, 'p-new'), true);
  assert.equal(await deleteContent(db, 'p-new'), false);
});

test('references are checked, and deleting a parent removes its children', async () => {
  const { db } = await setup();
  await seedContentOnce(db, SEED_CONTENT, 'n');
  const orphan = await saveContent(db, { id: 'e1', kind: 'event', data: { community: 'nope', title_en: 'X', date: '2026-12-01' } }, 't');
  assert.equal(orphan.ok, false);
  assert.equal((await listContent(db, 'event')).length, 2);
  await deleteContent(db, 'sample-community-ahmedabad');
  assert.equal((await listContent(db, 'event')).map((e) => e.id).join(), 'sample-event-yatra');
  await deleteContent(db, 'sample-ngo-one');
  assert.equal((await listContent(db, 'campaign')).length, 0);
});

test('preview choices are per owner and toggle on and off', async () => {
  const { db } = await setup();
  await setChoice(db, 'o1', 'community_join', 'c1', true, 'n');
  await setChoice(db, 'o1', 'community_join', 'c1', true, 'n'); // idempotent
  assert.deepEqual([...(await listChoices(db, 'o1', 'community_join'))], ['c1']);
  assert.equal((await listChoices(db, 'o2', 'community_join')).size, 0);
  assert.equal((await listChoices(db, 'o1', 'event_rsvp')).size, 0);
  await setChoice(db, 'o1', 'community_join', 'c1', false, 'n');
  assert.equal((await listChoices(db, 'o1', 'community_join')).size, 0);
});

test('a device seeded by the first version gets sample text refreshed, but keeps edits and deletions', async () => {
  const { raw, db } = await setup();
  const old = { ...SEED_CONTENT.find((x) => x.id === 'sample-giriraj')!, data: { region: 'Govardhan', title_en: 'Old Braj title', body_en: 'Old Braj body' } };
  for (const s of SEED_CONTENT) {
    raw.prepare("INSERT INTO local_content (id, kind, data, sample, created_at, updated_at) VALUES (?, ?, ?, 1, 'o', 'o')").run(s.id, s.kind, JSON.stringify(s.id === old.id ? old.data : s.data));
  }
  raw.prepare("INSERT INTO device_preferences (key, value, updated_at) VALUES ('content_seeded_v1', '1', 'o')").run();
  await deleteContent(db, 'sample-place-nidhivan');
  await saveContent(db, { id: 'sample-place-prem-mandir', kind: 'place', data: { region: 'Vrindavan', name_en: 'My own name' } }, 'mine');

  assert.equal(await seedContentOnce(db, SEED_CONTENT, 'n'), true);
  const stories = await listContent(db, 'story');
  const refreshed = stories.find((x) => x.id === 'sample-giriraj')!;
  assert.notEqual(refreshed.data.title_en, 'Old Braj title');
  const places = await listContent(db, 'place');
  assert.equal(places.some((p) => p.id === 'sample-place-nidhivan'), false, 'a deleted sample is not brought back');
  assert.equal(places.find((p) => p.id === 'sample-place-prem-mandir')!.data.name_en, 'My own name', 'an owner edit is kept');
  assert.equal(await seedContentOnce(db, SEED_CONTENT, 'again'), false);
});
