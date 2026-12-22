import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateSendRequest } from './push.ts';
import { canAnnounce, decisionOf, reviewMessage } from './seva-review-push.ts';

const U = '123e4567-e89b-12d3-a456-426614174000';

describe('My Seva decision push', () => {
  it('only decided requests are announced', () => {
    assert.equal(decisionOf('approved'), 'approved');
    assert.equal(decisionOf('rejected'), 'rejected');
    assert.equal(decisionOf('submitted'), null);
    assert.equal(decisionOf(undefined), null);
  });
  it('only a recent decision is announced', () => {
    const now = Date.parse('2026-12-23T12:00:00Z');
    assert.equal(canAnnounce('2026-12-23T11:30:00Z', now), true);
    assert.equal(canAnnounce('2026-12-23T09:00:00Z', now), false);
    assert.equal(canAnnounce('2026-12-23T12:30:00Z', now), false);
    assert.equal(canAnnounce(null, now), false);
    assert.equal(canAnnounce('nonsense', now), false);
  });
  it('the message is valid for send-push, opens My requests and carries no names', () => {
    for (const d of ['approved', 'rejected'] as const) {
      const m = reviewMessage(U, d);
      const v = validateSendRequest({ userIds: m.userIds, title: m.title, body: m.body, route: m.route });
      assert.equal(v.ok, true, d);
      assert.equal(m.route, '/seva/requests');
    }
    assert.match(reviewMessage(U, 'approved').body, /approved/);
    assert.doesNotMatch(reviewMessage(U, 'rejected').body, /approved/);
  });
});
