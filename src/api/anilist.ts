import { db } from '../lib/db';
import { normalizeTitle } from '../lib/series';
import { fetchJsonWithRetry, RateLimitedQueue } from './queue';

/** Fiche d'une œuvre. AniList ne donne ni chapitres ni dates en français : on n'en tire que l'habillage. */
export interface SeriesMeta {
  anilistId: number;
  titles: string[];
  cover: string | null;
  color: string | null;
  /** Genres et étiquettes, en anglais. */
  labels: string[];
  /** Résumé en anglais. */
  summary: string | null;
  status: string | null;
  /** Nombre total de chapitres de l'œuvre finie (édition d'origine). */
  total: number | null;
  country: string;
  adult: boolean;
  /** Plateforme française officielle. */
  link: { site: string; url: string } | null;
}

interface Media {
  id: number;
  title: { romaji: string | null; english: string | null; native: string | null };
  synonyms: string[];
  coverImage: { large: string | null; color: string | null };
  genres: string[];
  tags: { name: string; rank: number }[];
  description: string | null;
  status: string | null;
  chapters: number | null;
  countryOfOrigin: string;
  isAdult: boolean;
  externalLinks: { site: string; url: string; language: string | null; type: string }[];
}

const FIELDS =
  'id title{romaji english native} synonyms coverImage{large color} genres tags{name rank} description(asHtml:false) status chapters countryOfOrigin isAdult externalLinks{site url language type}';
const queue = new RateLimitedQueue(20, 3);
const MONTH = 30 * 86400_000;
const BATCH = 5;
/** Œuvres désignées par leur numéro : leur titre seul prête à confusion. */
const FIXED: Record<string, number> = { 'one-piece': 30013, 'black-clover': 86123 };

const plain = (s: string | null) =>
  s
    ?.replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n*\(Source:[\s\S]*$/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim() || null;

const secure = (url: string) => (/^https:\/\//.test(url) ? url : null);

function toMeta(m: Media): SeriesMeta {
  const fr = m.externalLinks.find((l) => l.language === 'French' && l.type === 'STREAMING' && secure(l.url));
  return {
    anilistId: m.id,
    titles: [m.title.english, m.title.romaji, m.title.native, ...m.synonyms].filter((t): t is string => !!t),
    cover: m.coverImage.large,
    color: m.coverImage.color,
    labels: [...m.genres, ...m.tags.filter((t) => t.rank >= 50).map((t) => t.name)],
    summary: plain(m.description),
    status: m.status,
    total: m.chapters,
    country: m.countryOfOrigin,
    adult: m.isAdult,
    link: fr ? { site: fr.site, url: fr.url } : null,
  };
}

const request = async <T>(query: string, variables: Record<string, unknown>, signal?: AbortSignal) =>
  (
    await fetchJsonWithRetry<{ data: T }>(
      queue,
      'https://graphql.anilist.co',
      { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }) },
      { signal, retries: 2, networkBackoffMs: 5000 },
    )
  ).data;

/** Cherche les fiches manquantes, par petits lots, et les garde un mois. Hors connexion, les fiches connues restent. */
export async function fetchMissingMeta(series: { id: string; title: string }[], signal?: AbortSignal) {
  const known = await db.meta.bulkGet(series.map((s) => s.id));
  const todo = series.filter((_, i) => !known[i] || Date.now() - known[i]!.fetchedAt > MONTH);
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const params = batch.map((s, j) => (FIXED[s.id] ? `$v${j}:Int` : `$v${j}:String`)).join(',');
    const body = batch
      .map((s, j) => `a${j}:Page(perPage:5){media(${FIXED[s.id] ? 'id' : 'search'}:$v${j},type:MANGA,format_not:NOVEL){${FIELDS}}}`)
      .join(' ');
    const data = await request<Record<string, { media: Media[] }>>(
      `query(${params}){${body}}`,
      Object.fromEntries(batch.map((s, j) => [`v${j}`, FIXED[s.id] ?? s.title])),
      signal,
    );
    await db.meta.bulkPut(
      batch.map((s, j) => {
        const found = (data[`a${j}`]?.media ?? []).map(toMeta);
        // Sans titre identique, on préfère ne rien afficher plutôt que la fiche d'une autre œuvre.
        const wanted = normalizeTitle(s.title);
        const meta = FIXED[s.id] ? found[0] : found.find((m) => m.country !== 'JP' && m.titles.some((t) => normalizeTitle(t) === wanted));
        return { id: s.id, meta: meta ?? null, fetchedAt: Date.now() };
      }),
    );
  }
}

/** Recherche libre : permet de retrouver une série du catalogue par son titre français, anglais ou original. */
export async function searchWorks(text: string, signal?: AbortSignal): Promise<SeriesMeta[]> {
  const data = await request<{ Page: { media: Media[] } }>(
    `query($s:String){Page(perPage:8){media(search:$s,type:MANGA,format_not:NOVEL,isAdult:false){${FIELDS}}}}`,
    { s: text },
    signal,
  );
  return data.Page.media.map(toMeta).filter((m) => m.country !== 'JP');
}
