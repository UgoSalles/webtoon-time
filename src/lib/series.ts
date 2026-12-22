import { addDays, daysBetween, parisDay } from './dates.ts';

/** Une série du catalogue (voir collector/parse.mjs). `c` : numéro de chapitre français → premier jour de sortie. */
export interface CatalogueSeries {
  id: string;
  t: string;
  k: 'webtoon' | 'manga';
  at: string;
  c: Record<string, string>;
}
export interface Catalogue {
  version: number;
  updatedAt: string;
  series: Record<string, CatalogueSeries>;
  /** Dates annoncées par le planning : id → [chapitre, instant ISO]. */
  next: Record<string, [number, string]>;
}

/** Série ajoutée à la main : les sorties sont calculées à partir du rythme. */
export interface ManualSchedule {
  latest: number;
  /** Jour de sortie du chapitre `latest`. */
  since: string;
  /** Jours entre deux chapitres. 0 : pas de rythme connu. */
  every: number;
}

export interface NextRelease {
  chapter: number;
  day: string;
  at: string | null;
  source: 'announced' | 'estimated' | 'manual';
}

export const SOURCE_LABEL: Record<NextRelease['source'], string> = {
  announced: 'Annoncée',
  estimated: 'Estimée',
  manual: 'Saisie à la main',
};

/** Tous les chapitres sortis, du premier au dernier (les demi-chapitres seulement s'ils ont été relevés). */
export function chaptersOf(s: CatalogueSeries): number[] {
  const seen = Object.keys(s.c).map(Number);
  const max = Math.floor(Math.max(0, ...seen));
  const all = new Set(seen);
  for (let n = 1; n <= max; n++) all.add(n);
  return [...all].sort((a, b) => a - b);
}

export function manualChapters(m: ManualSchedule, today = parisDay()): number[] {
  const extra = m.every > 0 ? Math.max(0, Math.floor(daysBetween(m.since, today) / m.every)) : 0;
  return Array.from({ length: m.latest + extra }, (_, i) => i + 1);
}

/** Date calculée d'un chapitre d'une série saisie à la main (null avant la date de référence). */
export const manualDate = (m: ManualSchedule, chapter: number) =>
  chapter < m.latest || (chapter > m.latest && m.every <= 0) ? null : addDays(m.since, (chapter - m.latest) * m.every);

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

/**
 * Prochaine sortie française. Une date n'est estimée que si les dernières sorties sont régulières
 * et que la série n'a pas déjà manqué son rendez-vous ; sinon null (« Date inconnue »), jamais une date inventée.
 */
export function nextRelease(s: CatalogueSeries, announced: [number, string] | undefined, now = Date.now()): NextRelease | null {
  const last = Math.max(0, ...Object.keys(s.c).map(Number));
  if (announced && announced[0] > last && Date.parse(announced[1]) > now)
    return { chapter: announced[0], day: parisDay(Date.parse(announced[1])), at: announced[1], source: 'announced' };

  const days = [...new Set(Object.values(s.c))].sort().slice(-7);
  if (days.length < 4) return null;
  const gaps = days.slice(1).map((d, i) => daysBetween(days[i]!, d));
  const g = median(gaps);
  const regular = gaps.filter((x) => Math.abs(x - g) <= Math.max(1, g * 0.2)).length / gaps.length;
  const day = addDays(days.at(-1)!, g);
  if (regular < 2 / 3 || g > 35 || day < parisDay(now)) return null;
  return { chapter: Math.floor(last) + 1, day, at: null, source: 'estimated' };
}

export function manualNext(m: ManualSchedule, today = parisDay()): NextRelease | null {
  if (m.every <= 0) return null;
  const chapter = manualChapters(m, today).length + 1;
  return { chapter, day: manualDate(m, chapter)!, at: null, source: 'manual' };
}

/** Titre simplifié pour comparer deux écritures d'un même nom. */
export const normalizeTitle = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\b(the|a|an|le|la|les|l)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const formatChapter = (n: number) => String(n).replace('.', ',');
