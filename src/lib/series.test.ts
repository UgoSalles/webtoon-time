import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chaptersOf, manualChapters, manualNext, nextRelease, normalizeTitle, type CatalogueSeries } from './series.ts';
import { countdown } from './dates.ts';

const serie = (c: Record<string, string>): CatalogueSeries => ({ id: 'x', t: 'X', k: 'webtoon', at: '', c });
const weekly = serie({ 10: '2026-12-01', 11: '2026-12-08', 12: '2026-12-15', 13: '2026-12-22' });
const at = (day: string) => Date.parse(`${day}T12:00:00Z`);

test('les chapitres antérieurs au relevé sont comptés', () => {
  assert.equal(chaptersOf(weekly).length, 13);
  assert.deepEqual(chaptersOf(serie({ 2: 'a', '2.5': 'b' })), [1, 2, 2.5]);
});

test('date estimée seulement si le rythme est régulier et tenu', () => {
  assert.deepEqual(nextRelease(weekly, undefined, at('2026-12-23')), { chapter: 14, day: '2026-12-29', at: null, source: 'estimated' });
  assert.equal(nextRelease(weekly, undefined, at('2027-01-15')), null, 'série arrêtée : date inconnue');
  const irregular = serie({ 1: '2026-10-01', 2: '2026-10-04', 3: '2026-11-15', 4: '2026-12-21' });
  assert.equal(nextRelease(irregular, undefined, at('2026-12-22')), null);
});

test('une date annoncée passe avant l’estimation, sauf si elle est dépassée', () => {
  const iso = '2026-12-24T17:00:00.000Z';
  assert.equal(nextRelease(weekly, [14, iso], at('2026-12-23'))?.source, 'announced');
  assert.equal(nextRelease(weekly, [13, iso], at('2026-12-23'))?.source, 'estimated');
});

test('série saisie à la main', () => {
  const m = { latest: 5, since: '2026-12-01', every: 7 };
  assert.equal(manualChapters(m, '2026-12-22').length, 8);
  assert.deepEqual(manualNext(m, '2026-12-22'), { chapter: 9, day: '2026-12-29', at: null, source: 'manual' });
  assert.equal(manualNext({ ...m, every: 0 }, '2026-12-22'), null);
});

test('compte à rebours au fuseau de Paris', () => {
  const now = Date.parse('2026-12-22T22:30:00Z'); // 23 h 30 à Paris
  assert.equal(countdown('2026-12-23', null, now), 'demain');
  assert.equal(countdown('2026-12-28', null, now), 'dans 6 jours');
  assert.equal(countdown('2026-12-23', '2026-12-23T03:40:00Z', now), 'dans 5 h');
  assert.equal(countdown('2026-12-23', null, Date.parse('2026-12-22T23:30:00Z')), 'aujourd’hui');
});

test('titres comparés sans accents, articles ni ponctuation', () => {
  assert.equal(normalizeTitle('The Knight’s Été !'), normalizeTitle("knights ete"));
});
