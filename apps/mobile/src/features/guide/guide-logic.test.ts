import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  emptyGuideState,
  parseGuideState,
  resetGuides,
  resumeIndex,
  serialiseGuideState,
  shouldOffer,
  tourStatus,
  withOfferDismissed,
  withProgress,
} from './guide-logic.ts';
import type { GuideTour } from './guide-types.ts';

const tour = { id: 'yatra', version: 1, since: '1.1.0', route: '/yatra', order: 1, steps: [{ id: 'a', kind: 'info' }, { id: 'b', kind: 'info' }] } as unknown as GuideTour;
const now = new Date('2026-12-23T10:00:00Z');
const ctx = { now, offeredThisSession: false, tourActive: false };

describe('guide state storage', () => {
  it('reads nothing as an empty state', () => {
    assert.deepEqual(parseGuideState(undefined), emptyGuideState());
    assert.deepEqual(parseGuideState('not json'), emptyGuideState());
    assert.deepEqual(parseGuideState('{"v":2}'), emptyGuideState());
  });
  it('round-trips and drops damaged entries', () => {
    const s = withProgress(emptyGuideState(), tour, 'inProgress', 1, now);
    assert.deepEqual(parseGuideState(serialiseGuideState(s)), s);
    const bad = parseGuideState('{"v":1,"tours":{"x":{"status":"weird","step":1,"version":1,"at":"z"},"y":{"status":"done","step":2,"version":1,"at":"z"}},"offersDismissed":{"a":-3,"b":2}}');
    assert.deepEqual(Object.keys(bad.tours), ['y']);
    assert.deepEqual(bad.offersDismissed, { b: 2 });
  });
});

describe('tour status and versions', () => {
  it('follows new, in progress, done', () => {
    let s = emptyGuideState();
    assert.equal(tourStatus(s, tour), 'new');
    s = withProgress(s, tour, 'inProgress', 1, now);
    assert.equal(tourStatus(s, tour), 'inProgress');
    assert.equal(resumeIndex(s, tour), 1);
    s = withProgress(s, tour, 'done', 2, now);
    assert.equal(tourStatus(s, tour), 'done');
    assert.equal(resumeIndex(s, tour), 0);
  });
  it('shows a finished tour as updated when its version is raised, and offers it again', () => {
    const s = withProgress(emptyGuideState(), tour, 'done', 2, now);
    const v2 = { ...tour, version: 2 } as GuideTour;
    assert.equal(tourStatus(s, v2), 'updated');
    assert.equal(shouldOffer(s, v2, ctx), true);
    assert.equal(resumeIndex(withProgress(emptyGuideState(), tour, 'inProgress', 1, now), v2), 0);
  });
});

describe('offering a guide', () => {
  it('offers a new tour once the quiet rules allow', () => {
    assert.equal(shouldOffer(emptyGuideState(), tour, ctx), true);
  });
  it('never offers while a tour is showing or when one was already offered this session', () => {
    assert.equal(shouldOffer(emptyGuideState(), tour, { ...ctx, tourActive: true }), false);
    assert.equal(shouldOffer(emptyGuideState(), tour, { ...ctx, offeredThisSession: true }), false);
  });
  it('does not offer a finished or skipped tour', () => {
    assert.equal(shouldOffer(withProgress(emptyGuideState(), tour, 'done', 2, now), tour, ctx), false);
    assert.equal(shouldOffer(withProgress(emptyGuideState(), tour, 'skipped', 1, now), tour, ctx), false);
  });
  it('waits a day after any prompt and stops after two dismissals', () => {
    const s = withOfferDismissed(emptyGuideState(), 'yatra', now);
    assert.equal(shouldOffer(s, tour, { ...ctx, now: new Date('2026-12-23T20:00:00Z') }), false);
    assert.equal(shouldOffer(s, tour, { ...ctx, now: new Date('2026-12-24T11:00:00Z') }), true);
    const twice = withOfferDismissed(s, 'yatra', now);
    assert.equal(shouldOffer(twice, tour, { ...ctx, now: new Date('2027-02-01T00:00:00Z') }), false);
  });
});

describe('starting guides again', () => {
  it('forgets progress and dismissed offers', () => {
    const s = resetGuides(withOfferDismissed(withProgress(emptyGuideState(), tour, 'done', 2, now), 'yatra', now));
    assert.deepEqual(s.tours, {});
    assert.deepEqual(s.offersDismissed, {});
  });
});
