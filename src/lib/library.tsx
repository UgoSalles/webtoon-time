import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SeriesMeta } from '../api/anilist';
import { cachedCatalogue, refreshCatalogue } from '../api/catalogue';
import { db, type EntryRow } from './db';
import { chaptersOf, manualChapters, manualNext, nextRelease, type Catalogue, type CatalogueSeries, type NextRelease } from './series';

/** Une série de la bibliothèque, prête à afficher. */
export interface LibraryItem {
  id: string;
  title: string;
  entry: EntryRow;
  meta: SeriesMeta | null;
  chapters: number[];
  read: Set<number>;
  unread: number[];
  /** Chapitres apparus depuis la visite précédente. */
  fresh: number;
  next: NextRelease | null;
  finished: boolean;
  paused: boolean;
  favorite: boolean;
  shelf: 'later' | 'reading' | 'done';
}

interface Library {
  ready: boolean;
  catalogue: Catalogue | null;
  /** Faux si la dernière mise à jour a échoué : les données affichées sont alors les dernières valides. */
  updateOk: boolean;
  updating: boolean;
  items: LibraryItem[];
  byId: Map<string, LibraryItem>;
}

const Ctx = createContext<Library | null>(null);
export const useLibrary = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('LibraryProvider manquant');
  return v;
};

const REFRESH_MS = 10 * 60_000;

export const isFinished = (s: CatalogueSeries | undefined, meta: SeriesMeta | null, mark: EntryRow['mark']) => {
  if (mark === 'finished') return true;
  // L'œuvre d'origine finie ne suffit pas : il faut aussi que tous ses chapitres soient sortis en français.
  const last = s ? Math.max(0, ...Object.keys(s.c).map(Number)) : 0;
  return meta?.status === 'FINISHED' && !!meta.total && last >= meta.total;
};

function useCatalogue() {
  const client = useQueryClient();
  const local = useQuery({ queryKey: ['catalogue', 'local'], queryFn: cachedCatalogue, staleTime: Infinity });
  const remote = useQuery({ queryKey: ['catalogue', 'remote'], queryFn: refreshCatalogue, staleTime: REFRESH_MS, refetchInterval: REFRESH_MS });
  // Au retour dans l'appli (iOS la garde en mémoire), on revérifie tout de suite.
  useEffect(() => {
    const onShow = () => document.visibilityState === 'visible' && void client.invalidateQueries({ queryKey: ['catalogue', 'remote'] });
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('online', onShow);
    return () => (document.removeEventListener('visibilitychange', onShow), window.removeEventListener('online', onShow));
  }, [client]);
  return {
    catalogue: remote.data?.catalogue ?? local.data ?? null,
    updateOk: remote.data?.ok ?? true,
    updating: remote.isFetching,
    settled: !!remote.data || !!local.data,
  };
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { catalogue, updateOk, updating, settled } = useCatalogue();
  const entries = useLiveQuery(() => db.entries.toArray());
  const reads = useLiveQuery(() => db.read.toArray());
  const metas = useLiveQuery(() => db.meta.toArray());
  const [fresh, setFresh] = useState<Record<string, number>>({});

  const items = useMemo<LibraryItem[]>(() => {
    if (!entries || !reads || !metas) return [];
    const readBy = new Map<string, Set<number>>();
    for (const r of reads) {
      const set = readBy.get(r.id);
      if (set) set.add(r.n);
      else readBy.set(r.id, new Set([r.n]));
    }
    const metaBy = new Map(metas.map((m) => [m.id, m.meta]));
    return entries.map((entry) => {
      const s = catalogue?.series[entry.id];
      const meta = metaBy.get(entry.id) ?? null;
      const chapters = entry.manual ? manualChapters(entry.manual) : s ? chaptersOf(s) : [];
      const read = readBy.get(entry.id) ?? new Set<number>();
      const unread = chapters.filter((n) => !read.has(n));
      const finished = isFinished(s, meta, entry.mark);
      const next = finished || entry.mark === 'paused' ? null : entry.manual ? manualNext(entry.manual) : s ? nextRelease(s, catalogue?.next[entry.id]) : null;
      return {
        id: entry.id,
        title: s?.t ?? entry.title,
        entry,
        meta,
        chapters,
        read,
        unread,
        fresh: Math.min(fresh[entry.id] ?? 0, unread.length),
        next,
        finished,
        favorite: !!entry.favorite,
        paused: entry.mark === 'paused' || (!next && !finished && meta?.status === 'HIATUS'),
        shelf: read.size === 0 ? 'later' : finished && unread.length === 0 && chapters.length > 0 ? 'done' : 'reading',
      };
    });
  }, [catalogue, entries, reads, metas, fresh]);

  // Repère les chapitres apparus depuis la dernière visite, puis retient où on en est.
  useEffect(() => {
    const late = items.filter((i) => (i.chapters.at(-1) ?? 0) > i.entry.seen);
    if (!late.length) return;
    void db
      .transaction('rw', db.entries, async () => {
        const found: Record<string, number> = {};
        for (const i of late) {
          const row = await db.entries.get(i.id);
          const last = i.chapters.at(-1)!;
          if (!row || last <= row.seen) continue;
          if (row.seen > 0) found[i.id] = i.chapters.filter((n) => n > row.seen).length;
          await db.entries.update(i.id, { seen: last });
        }
        return found;
      })
      .then((found) => {
        if (Object.keys(found).length) setFresh((f) => ({ ...f, ...found }));
      });
  }, [items]);

  const value = useMemo<Library>(
    () => ({
      ready: settled && !!entries && !!reads && !!metas,
      catalogue,
      updateOk,
      updating,
      items,
      byId: new Map(items.map((i) => [i.id, i])),
    }),
    [settled, entries, reads, metas, catalogue, updateOk, updating, items],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
