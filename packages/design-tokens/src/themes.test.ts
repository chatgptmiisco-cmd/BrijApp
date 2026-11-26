import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastRatio, mix } from './color.ts';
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
  }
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
  assert.equal(THEME_CHOICES.length, 5);
});

test('mix interpolates endpoints exactly', () => {
  assert.equal(mix('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(mix('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(mix('#000000', '#FFFFFF', 0.5), '#808080');
});
