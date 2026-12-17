import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastRatio, mix } from './color.ts';
import { effectiveTextScale } from './scale.ts';
import { activeFestival, nextFestival, sanitiseWindows } from './festivals.ts';
import { FESTIVAL_THEME_IDS } from './palettes.ts';
import { resolveTheme, themes, THEME_CHOICES, type Theme } from './themes.ts';

const all = Object.values(themes);

function check(theme: Theme, fg: string, bg: string, min: number, label: string) {
  const r = contrastRatio(fg, bg);
  assert.ok(r >= min, `${theme.name}: ${label} ${fg} on ${bg} = ${r.toFixed(2)} (< ${min})`);
}

test('every theme meets WCAG AA for text roles', () => {
  for (const t of all) {
    const c = t.colors;
    for (const bg of [c.background, c.card]) {
      check(t, c.text, bg, 4.5, 'text');
      check(t, c.textSecondary, bg, 4.5, 'textSecondary');
      check(t, c.primary, bg, 4.5, 'primary as text');
      check(t, c.error, bg, 4.5, 'error');
      check(t, c.success, bg, 4.5, 'success');
      check(t, c.warning, bg, 4.5, 'warning');
    }
    check(t, c.text, c.surface, 4.5, 'text on surface');
    check(t, c.onPrimary, c.primary, 4.5, 'onPrimary on primary');
    check(t, c.text, c.tabBar, 4.5, 'text on tab bar');
    // soft tints used behind text and icons
    check(t, c.text, c.primarySoft, 4.5, 'text on primarySoft');
    check(t, c.primary, c.primarySoft, 4.5, 'primary on primarySoft');
    check(t, c.text, c.accentSoft, 4.5, 'text on accentSoft');
    // text on the brand wash (hero / immersive surfaces)
    for (const end of t.gradients.brand) check(t, c.onHero, end, 4.5, 'onHero on brand gradient');
  }
});

test('separators are visible hairlines, fainter than borders', () => {
  for (const t of all) {
    const sep = contrastRatio(t.colors.separator, t.colors.background);
    const border = contrastRatio(t.colors.border, t.colors.background);
    assert.ok(sep > 1.05, `${t.name} separator invisible (${sep.toFixed(2)})`);
    assert.ok(sep <= border + 0.001, `${t.name} separator stronger than border`);
  }
});

test('effective text scale never compounds the phone setting with the in-app preference', () => {
  assert.equal(effectiveTextScale(1, 1), 1);
  assert.equal(effectiveTextScale(1, 1.3), 1.3);
  assert.equal(effectiveTextScale(1.3, 1.3), 1.3, 'not 1.69');
  assert.equal(effectiveTextScale(1.15, 1.3), 1.3);
  assert.equal(effectiveTextScale(1.5, 1), 1.5, 'system setting alone is honoured');
  assert.equal(effectiveTextScale(3, 1.3), 2, 'bounded');
  assert.equal(effectiveTextScale(0.8, 1), 1, 'never below 1');
  assert.equal(effectiveTextScale(Number.NaN, 1.15), 1.15);
});

test('borders and focus-relevant boundaries are visible but not text-strength', () => {
  for (const t of all) {
    const r = contrastRatio(t.colors.border, t.colors.background);
    assert.ok(r > 1.15, `${t.name} border too faint (${r.toFixed(2)})`);
  }
});

test('dark flag matches background luminance', () => {
  for (const t of all) {
    const bgLum = contrastRatio(t.colors.background, '#000000');
    assert.equal(t.isDark, bgLum < 4, t.name);
  }
});

test('system choice follows the OS appearance, default is Vrindavan', () => {
  assert.equal(resolveTheme('system', 'light').id, 'vrindavan');
  assert.equal(resolveTheme('system', 'dark').id, 'shyam');
  assert.equal(resolveTheme('system', null).id, 'vrindavan');
  assert.equal(resolveTheme('govardhan', 'dark').id, 'govardhan');
  assert.equal(THEME_CHOICES.length, 6 + FESTIVAL_THEME_IDS.length);
});

test('mix interpolates endpoints exactly', () => {
  assert.equal(mix('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(mix('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(mix('#000000', '#FFFFFF', 0.5), '#808080');
});

test('festival choice uses the festival theme inside its window and the phone appearance outside', () => {
  assert.equal(resolveTheme('festival', 'light', '2027-03-22').id, 'holi');
  assert.equal(resolveTheme('festival', 'dark', '2027-10-29').id, 'diwali');
  assert.equal(resolveTheme('festival', 'light', '2027-06-01').id, 'vrindavan');
  assert.equal(resolveTheme('festival', 'dark', '2027-06-01').id, 'shyam');
  assert.equal(resolveTheme('festival', 'light').id, 'vrindavan');
  assert.equal(resolveTheme('diwali', 'light', '2027-03-22').id, 'diwali', 'a concrete pick always wins');
});

test('festival windows: inclusive edges, overlap, next, and bad admin data is dropped', () => {
  const w = [
    { theme: 'holi', start: '2027-03-10', end: '2027-03-20' },
    { theme: 'diwali', start: '2027-03-15', end: '2027-03-16' },
  ] as const;
  assert.equal(activeFestival('2027-03-10', w), 'holi');
  assert.equal(activeFestival('2027-03-20', w), 'holi');
  assert.equal(activeFestival('2027-03-21', w), null);
  assert.equal(activeFestival('2027-03-15', w), 'diwali', 'later start wins');
  assert.equal(nextFestival('2027-03-01', w)?.theme, 'holi');
  assert.equal(nextFestival('2027-03-20', w), null);
  const clean = sanitiseWindows([
    null, 'x', { theme: 'nope', start: '2027-01-01', end: '2027-01-02' },
    { theme: 'holi', start: '2027-02-01', end: '2027-01-01' },
    { theme: 'holi', start: '1 Jan', end: '2027-01-02' },
    { theme: 'holi', start: '2027-01-01', end: '2027-01-02' },
  ]);
  assert.deepEqual(clean, [{ theme: 'holi', start: '2027-01-01', end: '2027-01-02' }]);
});

test('every festival id has a palette and a theme', () => {
  for (const id of FESTIVAL_THEME_IDS) assert.equal(themes[id].id, id);
});
