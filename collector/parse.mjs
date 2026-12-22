// Lecture des pages « Derniers chapitres » et « Planning ». Fonctions pures, testées par parse.test.mjs.
// On ne relève que des faits : titre, numéro de chapitre français, date.

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export const decode = (s) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
    return String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  });

/** Date du jour à Paris, « AAAA-MM-JJ ». */
export const parisDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export const shiftDay = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

/**
 * « Aujourd'hui », « Hier » ou « Samedi 19 décembre » → « AAAA-MM-JJ ».
 * L'année n'est pas affichée : la liste est décroissante, donc on prend la plus récente qui ne dépasse pas `notAfter`.
 */
export function resolveDay(label, today, notAfter = today) {
  const l = label.trim().toLowerCase();
  if (l.startsWith('aujourd')) return today;
  if (l === 'hier') return shiftDay(today, -1);
  const m = l.match(/(\d{1,2})(?:er)?\s+(\p{L}+)(?:\s+(\d{4}))?$/u);
  const month = m ? MONTHS.indexOf(m[2]) : -1;
  if (!m || month < 0) return null;
  const at = (y) => `${y}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (m[3]) return at(m[3]);
  const year = Number(notAfter.slice(0, 4));
  return at(year) <= notAfter ? at(year) : at(year - 1);
}

/** « Chapitre 31 à 35 » → [31…35] ; « Chapitre 43.5 » → [43.5]. Les tomes et volumes sont ignorés. */
export function parseChapters(label) {
  const m = label.match(/^Chapitres?\s+(\d+(?:\.\d+)?)(?:\s*(à|et|-)\s*(\d+(?:\.\d+)?))?/i);
  if (!m) return [];
  const from = Number(m[1]);
  if (!m[3]) return [from];
  const to = Number(m[3]);
  if (to < from || to - from > 1000) return [to];
  const out = [from];
  for (let n = Math.floor(from) + 1; n <= to; n++) out.push(n);
  if (out.at(-1) !== to) out.push(to);
  return out;
}

const attr = (card, name) => {
  const m = card.match(new RegExp(`${name}="([^"]*)"`));
  return m ? decode(m[1]) : null;
};

function parseCard(card) {
  const path = (attr(card, 'href') ?? '').match(/^\/catalogue\/([^/]+)\/([^/]+)\/vf\/?$/);
  // Seule la version française compte : « /va/ » (anglais) et le reste sont écartés.
  if (!path || !/^<div class="[^"]*\bas-carte-scan\b/.test(card)) return null;
  const [, slug, variant] = path;
  return {
    id: variant === 'scan' ? slug : `${slug}~${variant}`,
    slug,
    variant,
    title: (attr(card, 'data-nom') ?? slug).replaceAll('’', "'"),
    kind: /as-badge-webtoon/.test(card) ? 'webtoon' : 'manga',
  };
}

const cards = (html) => html.split(/(?=<div class="as-carte )/).filter((c) => c.startsWith('<div class="as-carte '));

/** Page des derniers chapitres → entrées du plus récent au plus ancien. */
export function parseReleases(html, today, notAfter = today) {
  const entries = [];
  let last = notAfter;
  for (const part of html.split(/(?=<h2 class="nv-jour">)/).filter((p) => p.startsWith('<h2 class="nv-jour">'))) {
    const day = resolveDay(decode(part.match(/^<h2 class="nv-jour">([^<]*)/)[1]), today, last);
    if (!day) continue;
    last = day;
    for (const card of cards(part)) {
      const s = parseCard(card);
      const label = card.match(/<span>([^<]*)<\/span><span class="as-carte-temps">/);
      const chapters = s && label ? parseChapters(decode(label[1])) : [];
      if (chapters.length) entries.push({ ...s, day, chapters });
    }
  }
  return { entries, oldest: last };
}

/** Planning → prochaines sorties datées et encore à venir. */
export function parsePlanning(html, now) {
  const out = [];
  for (const card of cards(html)) {
    if (!/planning-card/.test(card) || /\bpl-sorti\b|Retardé|pause/i.test(card.slice(0, 200) + (card.match(/class="as-etat">([^<]*)/)?.[1] ?? ''))) continue;
    const s = parseCard(card.replace(/href="([^"]*?)\/?"/, 'href="$1/"'));
    const start = Number(attr(card, 'data-debut')) * 1000;
    const label = card.match(/<span>(Chapitre[^<]*)<\/span>/);
    const chapter = label ? parseChapters(label[1])[0] : undefined;
    if (s && start > now.getTime() && chapter !== undefined) out.push({ id: s.id, slug: s.slug, variant: s.variant, chapter, at: new Date(start).toISOString() });
  }
  return out;
}

/** Identifiant dans le catalogue ; null pour l'édition parallèle d'un manga suivi. */
export const seriesId = (e, mangas) => (e.slug in mangas ? (mangas[e.slug] === e.variant ? e.slug : null) : e.id);

/**
 * Ajoute des sorties au catalogue. Rien n'est jamais retiré : une panne ou une page vide laisse tout en place.
 * `mangas` associe chaque manga suivi à son édition de référence, par exemple { "black-clover": "scan" }.
 * Format d'une série : { id, t: titre, k: type, at: dernier jour, c: { "185": "2026-05-02" } }.
 */
export function mergeReleases(series, entries, mangas) {
  let added = 0;
  // Du plus ancien au plus récent : le titre et le type gardés sont ceux de la dernière parution.
  for (const e of [...entries].reverse()) {
    const id = seriesId(e, mangas);
    if (!id) continue;
    const isListedManga = id in mangas;
    const s = (series[id] ??= { id, t: e.title, k: e.kind, at: e.day, c: {} });
    if (e.day >= s.at) Object.assign(s, { t: e.title, k: isListedManga ? 'manga' : e.kind, at: e.day });
    for (const n of e.chapters) {
      const known = s.c[n];
      if (!known) added++;
      // Une remise en ligne ne doit pas rajeunir un chapitre : on garde la première date.
      if (!known || e.day < known) s.c[n] = e.day;
    }
  }
  return added;
}
