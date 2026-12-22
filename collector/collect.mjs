// Relevé des chapitres français. Usage : node collector/collect.mjs <fichier catalogue.json>
// Sans catalogue existant, tout l'historique est lu une fois (environ 5 minutes) ; ensuite quelques pages suffisent.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { mergeReleases, parisDay, parsePlanning, parseReleases, seriesId } from './parse.mjs';

const { base, mangas } = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8'));
const file = process.argv[2];
if (!file) throw new Error('Indique le chemin du catalogue.');

const UA = 'webtoon-time/1.0 (suivi personnel de chapitres)';
const PAUSE_MS = 1500;
const MAX_PAGES = 300;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function page(path) {
  let error;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(10_000 * attempt);
    try {
      const res = await fetch(base + path, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) });
      if (res.ok) return await res.text();
      error = new Error(`${path} : HTTP ${res.status}`);
      // Accès refusé : on s'arrête, on ne cherche pas à passer outre.
      if (res.status === 403 || res.status === 401) break;
    } catch (e) {
      error = e;
    }
  }
  throw error;
}

const now = new Date();
const today = parisDay(now);
const catalogue = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { version: 1, updatedAt: null, series: {}, next: {} };
const since = catalogue.updatedAt ? parisDay(new Date(Date.parse(catalogue.updatedAt) - 2 * 86400_000)) : null;

const entries = [];
let oldest = today;
for (let n = 1; n <= MAX_PAGES; n++) {
  const html = await page(`/nouveautes/?type=scans&page=${n}`);
  const r = parseReleases(html, today, oldest);
  if (n === 1 && !r.entries.length) throw new Error('Aucun chapitre lu : la page a sans doute changé. Catalogue conservé.');
  if (!r.entries.length) break;
  entries.push(...r.entries);
  oldest = r.oldest;
  if ((since && oldest < since) || !html.includes(`page=${n + 1}`)) break;
  await sleep(PAUSE_MS);
}
const added = mergeReleases(catalogue.series, entries, mangas);

// Les autres mangas japonais ne sont pas suivis.
for (const s of Object.values(catalogue.series)) if (s.k === 'manga' && !(s.id in mangas)) delete catalogue.series[s.id];

try {
  catalogue.next = Object.fromEntries(parsePlanning(await page('/planning/'), now).map((p) => [seriesId(p, mangas), [p.chapter, p.at]]).filter(([id]) => id && catalogue.series[id]));
} catch (e) {
  console.warn(`Planning indisponible, dates précédentes gardées : ${e.message}`);
}
catalogue.updatedAt = now.toISOString();
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(catalogue));
console.log(`${Object.keys(catalogue.series).length} séries, ${added} nouveaux chapitres, ${Object.keys(catalogue.next).length} dates annoncées.`);
