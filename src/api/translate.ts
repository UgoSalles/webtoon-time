import { useQuery } from '@tanstack/react-query';
import { db } from '../lib/db';

/**
 * Les résumés d'AniList sont en anglais : traduction à la volée (service public de Google, sans clé),
 * gardée sur l'appareil. Seul le texte du résumé est envoyé.
 */
const ENDPOINT = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fr&dt=t';

async function translate(text: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ q: text.slice(0, 4000) }), signal });
  if (!res.ok) throw new Error(`Traduction : HTTP ${res.status}`);
  const data = (await res.json()) as [string[][]?];
  const out = (data[0] ?? []).map((seg) => seg[0] ?? '').join('').trim();
  if (!out) throw new Error('Traduction vide');
  return out;
}

/** Résumé en français, ou null tant qu'il n'est pas disponible. */
export function useFrenchSummary(anilistId: number | undefined, text: string | null | undefined) {
  return useQuery({
    queryKey: ['resume', anilistId],
    enabled: !!text && !!anilistId,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const key = `fr:${anilistId}`;
      const hit = await db.cache.get(key);
      if (hit) return hit.value as string;
      const value = await translate(text!, signal);
      await db.cache.put({ key, value, fetchedAt: Date.now() });
      return value;
    },
  });
}
