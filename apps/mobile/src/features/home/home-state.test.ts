import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideHeroAction, greetingPeriod, planDashboard } from './home-state.ts';

test('no open journey: the hero offers Start and goes to the Yatra screen (it never records itself)', () => {
  const a = decideHeroAction(null);
  assert.equal(a.kind, 'start');
  assert.equal(a.route, '/yatra');
  assert.equal(a.labelKey, 'home.startParikrama');
  assert.equal(a.showsProgress, false);
});

test('an open journey never offers Start, so a second recording cannot be started from Home', () => {
  for (const state of ['PREPARING', 'RECORDING', 'PAUSED', 'INTERRUPTED', 'FINISHING'] as const) {
    assert.notEqual(decideHeroAction({ state }).kind, 'start', state);
    assert.equal(decideHeroAction({ state }).showsProgress, true, state);
  }
});

test('each state maps to the right action and an existing screen', () => {
  assert.deepEqual(
    (['RECORDING', 'PREPARING'] as const).map((s) => decideHeroAction({ state: s }).kind),
    ['continue', 'continue'],
  );
  assert.equal(decideHeroAction({ state: 'PAUSED' }).kind, 'resume');
  assert.equal(decideHeroAction({ state: 'INTERRUPTED' }).kind, 'recover');
  const finishing = decideHeroAction({ state: 'FINISHING' });
  assert.equal(finishing.kind, 'save');
  assert.equal(finishing.route, '/journey/review');
  assert.equal(decideHeroAction({ state: 'PAUSED' }).route, '/yatra');
});

test('dashboard shows only cards backed by real data', () => {
  const goals = [
    { id: 'g1', status: 'active', isJap: true },
    { id: 'g2', status: 'active', isJap: false },
    { id: 'g3', status: 'paused', isJap: false },
    { id: 'g4', status: 'archived', isJap: true },
  ];
  const plan = planDashboard({ goals, hasSavedJourney: true, hasOpenJourney: false, loaded: true });
  assert.deepEqual(plan.cards, ['jap', 'sankalp', 'latestJourney']);
  assert.equal(plan.japGoalId, 'g1');
  assert.equal(plan.sankalpGoalId, 'g2', 'a paused goal is not shown as current');
  assert.equal(plan.showWelcome, false);
});

test('only a journey saved: just that card, no welcome state and no empty sections', () => {
  const plan = planDashboard({ goals: [], hasSavedJourney: true, hasOpenJourney: false, loaded: true });
  assert.deepEqual(plan.cards, ['latestJourney']);
  assert.equal(plan.showWelcome, false);
});

test('a brand-new user gets one welcome state, but only after data has loaded', () => {
  const fresh = { goals: [], hasSavedJourney: false, hasOpenJourney: false };
  assert.equal(planDashboard({ ...fresh, loaded: true }).showWelcome, true);
  assert.equal(planDashboard({ ...fresh, loaded: false }).showWelcome, false, 'no flash while loading');
  assert.deepEqual(planDashboard({ ...fresh, loaded: true }).cards, []);
});

test('an active journey alone is not "empty": the hero already shows it', () => {
  const plan = planDashboard({ goals: [], hasSavedJourney: false, hasOpenJourney: true, loaded: true });
  assert.equal(plan.showWelcome, false);
});

test('paused and archived goals alone do not count as current activity', () => {
  const plan = planDashboard({
    goals: [{ id: 'a', status: 'paused', isJap: false }, { id: 'b', status: 'archived', isJap: true }],
    hasSavedJourney: false,
    hasOpenJourney: false,
    loaded: true,
  });
  assert.deepEqual(plan.cards, []);
  assert.equal(plan.showWelcome, true);
});

test('the greeting follows the local hour', () => {
  assert.equal(greetingPeriod(5), 'morning');
  assert.equal(greetingPeriod(11), 'morning');
  assert.equal(greetingPeriod(12), 'afternoon');
  assert.equal(greetingPeriod(16), 'afternoon');
  assert.equal(greetingPeriod(17), 'evening');
  assert.equal(greetingPeriod(23), 'evening');
});
