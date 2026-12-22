import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { fetchMissingMeta, type SeriesMeta } from '../api/anilist';
import { useFrenchSummary } from '../api/translate';
import { openAddSheet } from '../components/AddFlow';
import { Cover } from '../components/Cover';
import { Button, Empty, Screen } from '../components/Screen';
import { addDays, formatDay, parisDay } from '../lib/dates';
import { db } from '../lib/db';
import { useLibrary } from '../lib/library';
import { chaptersOf, type CatalogueSeries } from '../lib/series';
import { matchesThemes, themesOf } from '../lib/themes';
import { showToast } from '../store/toast';
import { useUi } from '../store/ui';

const WINDOW_DAYS = 90;

/** Jour d'arrivée en français : la première sortie d'un des trois premiers chapitres. */
const arrival = (s: CatalogueSeries) => [1, 2, 3].map((n) => s.c[n]).filter((d): d is string => !!d).sort()[0] ?? null;

function NewSeries({ s, day, meta, onOpen }: { s: CatalogueSeries; day: string; meta: SeriesMeta; onOpen: () => void }) {
  const summary = useFrenchSummary(meta.anilistId, meta.summary);
  const hide = async () => {
    await db.hidden.put({ id: s.id, title: s.t });
    showToast('Série masquée', () => db.hidden.delete(s.id));
  };
  return (
    <article className="shadow-card rounded-[10px] bg-surface p-3">
      <button type="button" onClick={onOpen} className="flex w-full gap-3 text-left">
        <Cover title={s.t} meta={meta} className="h-[132px] w-[88px] shrink-0 rounded-poster" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[16px] font-extrabold leading-5 text-ink">{s.t}</span>
          <span className="tnum mt-1 block text-[12px] text-ink-2">
            Arrivée en français le {formatDay(day)}
            {meta.link ? ` · ${meta.link.site}` : ''}
          </span>
          <span className="mt-1 block text-[12px] font-semibold text-ink-2">{themesOf(meta.labels).map((t) => t.label).join(' · ')}</span>
          {summary.data && <span className="mt-1.5 line-clamp-3 text-[13px] leading-[18px] text-ink">{summary.data}</span>}
          {summary.data && <span className="mt-0.5 block text-[11px] text-ink-2">Traduit automatiquement</span>}
        </span>
      </button>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={() => openAddSheet({ id: s.id, title: s.t, chapters: chaptersOf(s) })}>Ajouter</Button>
        <Button variant="quiet" className="flex-1" onClick={() => void hide()}>Pas intéressé</Button>
      </div>
    </article>
  );
}

export function ReleasesScreen({ onOpen, onThemes }: { onOpen: (id: string) => void; onThemes: () => void }) {
  const { catalogue, byId } = useLibrary();
  const { liked, excluded } = useUi();
  const hidden = useLiveQuery(() => db.hidden.toArray());
  const recent = useMemo(() => {
    const from = addDays(parisDay(), -WINDOW_DAYS);
    return Object.values(catalogue?.series ?? {})
      .filter((s) => s.k === 'webtoon')
      .map((s) => ({ s, day: arrival(s) }))
      .filter((x): x is { s: CatalogueSeries; day: string } => !!x.day && x.day >= from)
      .sort((a, b) => b.day.localeCompare(a.day));
  }, [catalogue]);
  const ids = recent.map((x) => x.s.id);
  const metas = useLiveQuery(() => db.meta.bulkGet(ids), [ids.join()]);
  const lookup = useQuery({
    queryKey: ['meta-sorties', ids.join()],
    enabled: ids.length > 0,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      await fetchMissingMeta(recent.map(({ s }) => ({ id: s.id, title: s.t })), signal);
      return true;
    },
  });

  const masked = new Set(hidden?.map((h) => h.id));
  const shown = recent.flatMap(({ s, day }, i) => {
    const meta = metas?.[i]?.meta;
    // Sans fiche, les thèmes sont inconnus : la série n'est pas proposée.
    const ok = meta && !meta.adult && !masked.has(s.id) && !byId.has(s.id) && matchesThemes(meta.labels, liked, excluded);
    return ok ? [{ s, day, meta }] : [];
  });

  return (
    <Screen title="Sorties" action={<button type="button" onClick={onThemes} className="-mr-2 h-11 px-2 text-[14px] font-bold text-ink">Thèmes</button>}>
      {!liked.length ? (
        <Empty title="Choisis tes thèmes" action={<Button onClick={onThemes}>Choisir mes thèmes</Button>}>Seules les nouvelles séries qui correspondent à tes goûts s’affichent ici.</Empty>
      ) : (
        <div className="space-y-3 px-page pt-4">
          {lookup.isFetching && <p className="text-center text-[13px] text-ink-2">Recherche des thèmes…</p>}
          {lookup.isError && <p className="text-center text-[13px] text-ink-2">Certaines fiches n’ont pas pu être chargées. Elles seront cherchées à la prochaine ouverture.</p>}
          {!shown.length && !lookup.isFetching && <Empty title="Rien de nouveau dans tes thèmes">Aucune série de tes thèmes n’est arrivée en français ces trois derniers mois.</Empty>}
          {shown.map((x) => <NewSeries key={x.s.id} {...x} onOpen={() => onOpen(x.s.id)} />)}
        </div>
      )}
    </Screen>
  );
}
