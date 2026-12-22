import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeReleases, parseChapters, parsePlanning, parseReleases, resolveDay } from './parse.mjs';

const card = (slug, title, label, { lang = 'vf', kind = 'webtoon', variant = 'scan' } = {}) =>
  `<div class="as-carte as-carte-scan as-carte-couleur" data-url="/catalogue/${slug}/" data-nom="${title}"><a class="as-carte-lien" href="/catalogue/${slug}/${variant}/${lang}/"><span class="as-badge as-badge-${kind}">x</span><span>${label}</span><span class="as-carte-temps">20:01</span></a></div>`;
const day = (label, ...cards) => `<h2 class="nv-jour">${label}</h2>${cards.join('')}`;

test('numéros de chapitres', () => {
  assert.deepEqual(parseChapters('Chapitre 185'), [185]);
  assert.deepEqual(parseChapters('Chapitre 31 à 33'), [31, 32, 33]);
  assert.deepEqual(parseChapters('Chapitre 43.5'), [43.5]);
  assert.deepEqual(parseChapters('Chapitre 7 et 8'), [7, 8]);
  assert.deepEqual(parseChapters('Tomes 1 à 19'), []);
});

test('dates, y compris au passage de l’année', () => {
  assert.equal(resolveDay("Aujourd'hui", '2027-01-01'), '2027-01-01');
  assert.equal(resolveDay('Hier', '2027-01-01'), '2026-12-31');
  assert.equal(resolveDay('Samedi 19 décembre', '2027-01-03'), '2026-12-19');
  assert.equal(resolveDay('Jeudi 1 janvier', '2026-12-22'), '2026-01-01');
});

test('seule la version française est lue', () => {
  const html = day('Hier', card('lookism', 'Lookism', 'Chapitre 618'), card('x', 'X', 'Chapitre 9', { lang: 'va' }));
  const { entries } = parseReleases(html, '2026-12-22');
  assert.deepEqual(entries.map((e) => [e.id, e.day, e.chapters]), [['lookism', '2026-12-21', [618]]]);
});

test('fusion : ajoute les nouveaux chapitres, ne retire rien, garde la première date', () => {
  const series = { lookism: { id: 'lookism', t: 'Lookism', k: 'webtoon', at: '2026-12-14', c: { 617: '2026-12-14' } } };
  const read = (html) => parseReleases(html, '2026-12-22').entries;
  assert.equal(mergeReleases(series, read(day('Hier', card('lookism', 'Lookism', 'Chapitre 617 à 618'))), {}), 1);
  assert.deepEqual(series.lookism.c, { 617: '2026-12-14', 618: '2026-12-21' });
  assert.equal(mergeReleases(series, [], {}), 0);
  assert.equal(Object.keys(series.lookism.c).length, 2);
});

test('les mangas suivis restent des mangas et ignorent les éditions parallèles', () => {
  const series = {};
  const { entries } = parseReleases(
    day('Hier', card('one-piece', 'One Piece', 'Chapitre 1202', { variant: 'scan_noir-et-blanc' }), card('one-piece', 'One Piece', 'Chapitre 5')),
    '2026-12-22',
  );
  mergeReleases(series, entries, { 'one-piece': 'scan_noir-et-blanc' });
  assert.deepEqual(Object.keys(series), ['one-piece']);
  assert.equal(series['one-piece'].k, 'manga');
  assert.deepEqual(Object.keys(series['one-piece'].c), ['1202']);
});

test('planning : seulement les dates à venir', () => {
  const now = new Date('2026-12-22T22:00:00Z');
  const p = (slug, ts, cls = '') =>
    `<div class="as-carte as-carte-scan planning-card Scans VF ${cls}" data-debut="${ts}"><a href="/catalogue/${slug}/scan/vf"><span>Chapitre 84</span></a></div>`;
  const future = now.getTime() / 1000 + 86400;
  assert.deepEqual(parsePlanning(p('a', future) + p('b', 1) + p('c', future, 'pl-sorti'), now), [
    { id: 'a', slug: 'a', variant: 'scan', chapter: 84, at: new Date(future * 1000).toISOString() },
  ]);
});
