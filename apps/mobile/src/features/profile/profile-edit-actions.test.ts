import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLOUD_NAME_LIMIT, loadEditableProfile, saveProfileName, type EditableProfile, type ProfileEditDeps } from './profile-edit-actions.ts';

function deps(over: Partial<ProfileEditDeps<EditableProfile>> = {}, log: string[] = []): ProfileEditDeps<EditableProfile> {
  return {
    loadProfile: async () => ({ name: 'Asha', photo: null }),
    restorePhoto: async () => 'restored.jpg',
    setName: async (_o, n) => void log.push(`set:${n}`),
    saveNameToCloud: async (_o, n) => void log.push(`cloud:${n}`),
    ...over,
  };
}

test('a signed-in person with no local photo gets the saved one restored after the first render', async () => {
  const seen: EditableProfile[] = [];
  await loadEditableProfile(deps(), 'o', true, (p) => seen.push(p));
  assert.deepEqual(seen, [{ name: 'Asha', photo: null }, { name: 'Asha', photo: 'restored.jpg' }]);
});

test('no restore for guests or when a photo already exists; a failing restore is ignored', async () => {
  let restores = 0;
  const counting = deps({ restorePhoto: async () => (restores++, 'x.jpg') });
  await loadEditableProfile(counting, 'o', false, () => undefined);
  await loadEditableProfile({ ...counting, loadProfile: async () => ({ name: 'A', photo: 'have.jpg' }) }, 'o', true, () => undefined);
  assert.equal(restores, 0);
  const seen: EditableProfile[] = [];
  await loadEditableProfile(deps({ restorePhoto: async () => { throw new Error('offline'); } }), 'o', true, (p) => seen.push(p));
  assert.equal(seen.length, 1);
});

test('an unreadable profile rejects so the screen can show its retry state', async () => {
  await assert.rejects(loadEditableProfile(deps({ loadProfile: async () => { throw new Error('db'); } }), 'o', true, () => undefined));
});

test('a blank name is rejected before anything is stored', async () => {
  const log: string[] = [];
  assert.equal(await saveProfileName(deps({}, log), 'o', '   '), 'empty');
  assert.deepEqual(log, []);
});

test('the trimmed name is stored locally and copied to the account, capped for the cloud', async () => {
  const log: string[] = [];
  assert.equal(await saveProfileName(deps({}, log), 'o', '  Asha  '), 'saved');
  assert.deepEqual(log, ['set:Asha', 'cloud:Asha']);
  const long = 'x'.repeat(CLOUD_NAME_LIMIT + 20);
  const log2: string[] = [];
  await saveProfileName(deps({}, log2), 'o', long);
  assert.equal(log2[1], `cloud:${'x'.repeat(CLOUD_NAME_LIMIT)}`);
});

test('a local save failure is reported and the cloud is not touched; a cloud failure never fails the save', async () => {
  const log: string[] = [];
  assert.equal(await saveProfileName(deps({ setName: async () => { throw new Error('x'); } }, log), 'o', 'A'), 'failed');
  assert.deepEqual(log, []);
  assert.equal(await saveProfileName(deps({ saveNameToCloud: async () => { throw new Error('net'); } }), 'o', 'A'), 'saved');
});
