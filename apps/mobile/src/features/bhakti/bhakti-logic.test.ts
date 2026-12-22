import assert from 'node:assert/strict';
import test from 'node:test';
import {
  audioKind, countBy, filterCompositions, formatDuration, letterOf, localized, mapAudio, wordPairs, mapComposition, mapDetail, sortAudio, sortCompositions,
  type AudioVariant, type Composition,
} from './bhakti-logic.ts';

const comp = (id: string, title: Record<string, string>, category = 'mantra', deity = 'shiva', sortPriority = 100): Composition =>
  ({ id, title, category, deity, artworkPath: null, sortPriority, status: 'draft', aliases: [], audio: [] });
const L = [
  comp('om-namah-shivaya', { en: 'Om Namah Shivaya', hi: 'ॐ नमः शिवाय' }),
  comp('hanuman-chalisa', { en: 'Hanuman Chalisa', hi: 'हनुमान चालीसा' }, 'chalisa', 'hanuman', 5),
  comp('radhe-radhe-naam-jaap', { en: 'Radhe Radhe Naam Jaap' }, 'naam_jaap', 'radha', 1),
];

test('localized falls back: reader language, English, Hindi, anything, null', () => {
  assert.equal(localized({ en: 'A', hi: 'अ' }, 'hi'), 'अ');
  assert.equal(localized({ en: 'A' }, 'gu'), 'A');
  assert.equal(localized({ hi: 'अ' }, 'gu'), 'अ');
  assert.equal(localized({ gu: 'અ' }, 'hi'), 'અ');
  assert.equal(localized({}, 'en'), null);
  assert.equal(localized(null, 'en'), null);
});

test('filter by category, deity and text; Hindi query finds the row and so does a slug word', () => {
  assert.equal(filterCompositions(L, { query: '', category: 'all', deity: 'all' }).length, 3);
  assert.deepEqual(filterCompositions(L, { query: '', category: 'chalisa', deity: 'all' }).map((c) => c.id), ['hanuman-chalisa']);
  assert.deepEqual(filterCompositions(L, { query: '', category: 'all', deity: 'radha' }).map((c) => c.id), ['radhe-radhe-naam-jaap']);
  assert.deepEqual(filterCompositions(L, { query: 'नमः', category: 'all', deity: 'all' }).map((c) => c.id), ['om-namah-shivaya']);
  assert.deepEqual(filterCompositions(L, { query: '  JAAP ', category: 'all', deity: 'all' }).map((c) => c.id), ['radhe-radhe-naam-jaap']);
  assert.equal(filterCompositions(L, { query: 'zzz', category: 'all', deity: 'all' }).length, 0);
  assert.equal(filterCompositions(L, { query: 'chalisa', category: 'mantra', deity: 'all' }).length, 0);
});

test('sort by priority then id; counts per category', () => {
  assert.deepEqual(sortCompositions(L).map((c) => c.id), ['radhe-radhe-naam-jaap', 'hanuman-chalisa', 'om-namah-shivaya']);
  assert.deepEqual(countBy(L, 'category'), { mantra: 1, chalisa: 1, naam_jaap: 1 });
});

test('audio kinds from the stored variant names, and a stable preferred order (published first)', () => {
  assert.equal(audioKind('voice-only_slow-chant'), 'voice');
  assert.equal(audioKind('musical_processed'), 'music');
  assert.equal(audioKind('jaap-single-repetition'), 'single');
  assert.equal(audioKind('jaap-loop-seamless'), 'continuous');
  assert.equal(audioKind('continuous-11x_musical'), 'continuous');
  assert.equal(audioKind('original-recording'), 'original');
  const a = (id: string, variant: string, status: AudioVariant['status']): AudioVariant =>
    ({ id, compositionId: 'c', sourceKind: 'ai_generated', voiceType: 'male', variant, engine: null, bucket: 'b', path: 'p', durationMs: 1000, status, licence: 'x', attribution: null });
  const sorted = sortAudio([a('3', 'continuous-11x_musical', 'draft'), a('2', 'musical_slow-chant', 'draft'), a('1', 'voice-only_slow-chant', 'draft'), a('9', 'continuous-11x_musical', 'published')]);
  assert.deepEqual(sorted.map((x) => x.id), ['9', '1', '2', '3']);
});

test('duration formatting', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65_400), '1:05');
  assert.equal(formatDuration(-5), '0:00');
});

test('row mapping tolerates missing values (no crash on a sparse draft row)', () => {
  const c = mapComposition({ id: 'x', title: null, category: 'mantra', deity: 'other' }, []);
  assert.deepEqual(c.title, {}); assert.equal(c.sortPriority, 1000); assert.equal(c.status, 'draft'); assert.equal(c.artworkPath, null);
  const d = mapDetail(null);
  assert.equal(d.textOriginal, null); assert.equal(d.meaning, null); assert.equal(d.textVerified, false);
  const au = mapAudio({ id: 'u', composition_id: 'x', source_kind: 'ai_generated', voice_type: 'male', variant: 'v', storage_bucket: 'b', storage_path: 'p', duration_ms: 2500, licence: 'l' });
  assert.equal(au.durationMs, 2500); assert.equal(au.status, 'draft'); assert.equal(au.engine, null);
});

test('search finds a composition by a merged-duplicate alias title', () => {
  const c = { ...comp('lingashtakam', { en: 'Lingashtakam' }), aliases: ['Brahma Murari Surarchita Lingam'] };
  assert.equal(filterCompositions([c], { query: 'brahma murari', category: 'all', deity: 'all' }).length, 1);
  assert.equal(filterCompositions([c], { query: 'hanuman', category: 'all', deity: 'all' }).length, 0);
});

test('letterOf files a prayer under the first letter of its title in the reader language', () => {
  const c = { title: { en: 'ganesh aarti', hi: 'गणेश आरती' } };
  assert.equal(letterOf(c, 'en'), 'G');
  assert.equal(letterOf(c, 'hi'), 'ग');
  assert.equal(letterOf(c, 'gu'), '#');
  assert.equal(letterOf({ title: { en: '  hanuman chalisa' } }, 'en'), 'H');
});

test('wordPairs pairs each word with its transliteration only when the counts agree', () => {
  const p = wordPairs('असतो मा सद्गमय ।\r\nतमसो मा ॥', 'asato mā sadgamaya |\r\ntamaso mā ||');
  assert.deepEqual(p.map((x) => x.word), ['असतो', 'मा', 'सद्गमय', 'तमसो', 'मा']);
  assert.deepEqual(p.map((x) => x.transliteration), ['asato', 'mā', 'sadgamaya', 'tamaso', 'mā']);
  assert.ok(wordPairs('असतो मा', 'asato').every((x) => x.transliteration === null));
  assert.deepEqual(wordPairs(null, null), []);
});
