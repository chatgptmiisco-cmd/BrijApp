import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideMerge, type MergeJournalEntry } from './merge.ts';

const base = { fromOwnerId: 'guest-1', toOwnerId: 'acct-1' };
const entry = (state: MergeJournalEntry['state']): MergeJournalEntry => ({
  id: 'j1',
  ...base,
  state,
});

test('never merges without explicit user confirmation', () => {
  assert.deepEqual(decideMerge({ ...base, userConfirmed: false, existing: undefined }), {
    action: 'needs-confirmation',
  });
  assert.deepEqual(decideMerge({ ...base, userConfirmed: false, existing: entry('STARTED') }), {
    action: 'needs-confirmation',
  });
});

test('first confirmed merge starts; an interrupted one resumes instead of restarting', () => {
  assert.deepEqual(decideMerge({ ...base, userConfirmed: true, existing: undefined }), {
    action: 'start',
  });
  assert.deepEqual(decideMerge({ ...base, userConfirmed: true, existing: entry('STARTED') }), {
    action: 'resume',
    journalId: 'j1',
  });
  assert.deepEqual(decideMerge({ ...base, userConfirmed: true, existing: entry('FAILED') }), {
    action: 'resume',
    journalId: 'j1',
  });
});

test('a completed merge is never repeated, even if asked again', () => {
  for (const userConfirmed of [true, false]) {
    assert.deepEqual(decideMerge({ ...base, userConfirmed, existing: entry('COMPLETED') }), {
      action: 'skip-already-merged',
    });
  }
});

test("one person's local history can never be attached to a different pair", () => {
  assert.throws(
    () =>
      decideMerge({
        fromOwnerId: 'guest-2',
        toOwnerId: 'acct-1',
        userConfirmed: true,
        existing: entry('STARTED'),
      }),
    RangeError,
  );
  assert.throws(
    () =>
      decideMerge({ fromOwnerId: 'x', toOwnerId: 'x', userConfirmed: true, existing: undefined }),
    RangeError,
  );
});
