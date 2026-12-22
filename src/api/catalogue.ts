import { CATALOGUE_URL } from '../appConfig';
import { db } from '../lib/db';
import type { Catalogue } from '../lib/series';

const KEY = 'catalogue';
/** Copie livrée avec l'appli : sert au premier lancement si l'adresse du dépôt ne répond pas. */
const BUNDLED_CATALOGUE_URL = `${import.meta.env.BASE_URL}data/catalogue.json`;

const isCatalogue = (c: unknown): c is Catalogue => {
  const x = c as Catalogue | null;
  return !!x && typeof x.updatedAt === 'string' && !!x.series && Object.keys(x.series).length > 0;
};

async function download(url: string): Promise<Catalogue | null> {
  try {
    const res = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(20_000) });
    const c: unknown = res.ok ? await res.json() : null;
    return isCatalogue(c) ? { ...c, next: c.next ?? {} } : null;
  } catch {
    return null;
  }
}

export const cachedCatalogue = async () => ((await db.cache.get(KEY))?.value as Catalogue | undefined) ?? null;

/**
 * Récupère le dernier catalogue. En cas de panne, celui de l'appareil est gardé tel quel,
 * et une série absente de la nouvelle version n'est jamais retirée.
 */
export async function refreshCatalogue(): Promise<{ catalogue: Catalogue | null; ok: boolean }> {
  const old = await cachedCatalogue();
  const remote = await download(CATALOGUE_URL);
  const fresh = remote ?? (old ? null : await download(BUNDLED_CATALOGUE_URL));
  if (!fresh || (old && fresh.updatedAt <= old.updatedAt)) return { catalogue: old, ok: !!remote };
  const merged: Catalogue = { ...fresh, series: { ...old?.series, ...fresh.series } };
  await db.cache.put({ key: KEY, value: merged, fetchedAt: Date.now() });
  return { catalogue: merged, ok: !!remote };
}
