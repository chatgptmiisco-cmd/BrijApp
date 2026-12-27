import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deleteAccountAndLocalData, type DeleteAccountDeps } from './delete-account-actions.ts';

function deps(over: Partial<DeleteAccountDeps> = {}, log: string[] = []): DeleteAccountDeps {
  return {
    activeOwnerId: async () => (log.push('owner'), 'acct-1'),
    deleteCloudAccount: async () => (log.push('cloud'), { ok: true }),
    clearLocalData: async (id) => void log.push(`clear:${id}`),
    rehydrateIdentity: async () => void log.push('hydrate'),
    ...over,
  };
}

test('deletes the cloud account first, then local data for the owner read BEFORE deletion, then re-reads identity', async () => {
  const log: string[] = [];
  assert.equal(await deleteAccountAndLocalData(deps({}, log)), 'deleted');
  assert.deepEqual(log, ['owner', 'cloud', 'clear:acct-1', 'hydrate']);
});

test('an open journey blocks deletion and leaves local data untouched', async () => {
  const log: string[] = [];
  const out = await deleteAccountAndLocalData(deps({ deleteCloudAccount: async () => ({ ok: false, reason: 'journey-open' }) }, log));
  assert.equal(out, 'journey-open');
  assert.deepEqual(log, ['owner']);
});

test('any other cloud failure is a plain failure and nothing local is cleared', async () => {
  const log: string[] = [];
  assert.equal(await deleteAccountAndLocalData(deps({ deleteCloudAccount: async () => ({ ok: false, reason: 'network' }) }, log)), 'failed');
  assert.equal(await deleteAccountAndLocalData(deps({ deleteCloudAccount: async () => { throw new Error('x'); } }, log)), 'failed');
  assert.ok(!log.some((l) => l.startsWith('clear')));
});

test('a local cleanup failure after the cloud account is gone still counts as deleted', async () => {
  const log: string[] = [];
  const out = await deleteAccountAndLocalData(deps({ clearLocalData: async () => { throw new Error('disk'); } }, log));
  assert.equal(out, 'deleted');
  assert.deepEqual(log, ['owner', 'cloud', 'hydrate']);
});
