import { useQuery } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchMissingMeta } from '../api/anilist';
import { useFrenchSummary } from '../api/translate';
import { openAddSheet, openProgressSheet } from '../components/AddFlow';
import { CheckButton } from '../components/CheckButton';
import { Cover } from '../components/Cover';
import { IconChevronRight, IconHeart, IconMore } from '../components/Icons';
import { Button, Empty } from '../components/Screen';
import { addSeries, markRead, markUnread, removeSeries, setFavorite, setMark, setProgress } from '../lib/actions';
import { countdown, formatDay } from '../lib/dates';
import { db } from '../lib/db';
import { isFinished, useLibrary } from '../lib/library';
import { chaptersOf, formatChapter, manualDate, nextRelease, SOURCE_LABEL } from '../lib/series';
import { themesOf } from '../lib/themes';
import { openActions } from '../store/sheet';
import { showToast } from '../store/toast';
import { statusLabel } from './LibraryScreen';

const ROW = 56;

export function SeriesScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const { catalogue, byId } = useLibrary();
  const navigate = useNavigate();
  const item = byId.get(id);
  const series = catalogue?.series[id];
  const title = item?.title ?? series?.t;
  const storedMeta = useLiveQuery(() => db.meta.get(id), [id]);
  const meta = storedMeta?.meta ?? null;
  useQuery({
    queryKey: ['meta', id],
    enabled: !!title && !item?.entry.manual,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      await fetchMissingMeta([{ id, title: title! }], signal);
      return true;
    },
  });
  const summary = useFrenchSummary(meta?.anilistId, meta?.summary);
  const [more, setMore] = useState(false);
  const [oldestFirst, setOldestFirst] = useState(false);

  const chapters = useMemo(() => item?.chapters ?? (series ? chaptersOf(series) : []), [item?.chapters, series]);
  const rows = useMemo(() => (oldestFirst ? chapters : [...chapters].reverse()), [chapters, oldestFirst]);
  const scroller = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 12,
    scrollMargin: list.current?.offsetTop ?? 0,
  });

  if (!title) return <Empty title="Série introuvable" action={<Button onClick={onBack}>Retour</Button>}>Elle n’est ni dans le catalogue ni dans ta bibliothèque.</Empty>;

  const finished = item?.finished ?? isFinished(series, meta, null);
  const next = item ? item.next : series && !finished ? nextRelease(series, catalogue?.next[id]) : null;
  const paused = item?.paused ?? (!next && !finished && meta?.status === 'HIATUS');
  const themes = themesOf(meta?.labels ?? []);
  const readCount = item ? chapters.length - item.unread.length : 0;
  const dateOf = (n: number) => (item?.entry.manual ? manualDate(item.entry.manual, n) : series?.c[n]) ?? null;

  const add = () => openAddSheet({ id, title, chapters });
  const toggle = async (n: number) => {
    if (!item) return add();
    if (item.read.has(n)) await markUnread(id, [n]);
    else await markRead(id, [n]);
  };
  const readUpTo = async (n: number) => {
    const undo = await markRead(id, chapters.filter((c) => c <= n));
    showToast(`Lu jusqu’au chapitre ${formatChapter(n)}`, undo);
  };
  const toggleFavorite = async () => {
    if (item) return void (await setFavorite(id, !item.favorite));
    await addSeries(id, title, chapters, 0);
    await setFavorite(id, true);
    showToast('Ajoutée à ta bibliothèque et à tes favoris', async () => void (await removeSeries(id)));
  };
  const chapterMenu = (n: number) =>
    item
      ? openActions(`Chapitre ${formatChapter(n)}`, [
          { label: 'Tout marquer comme lu jusqu’ici', onClick: () => readUpTo(n) },
          {
            label: 'Je m’étais arrêté ici : décocher la suite',
            onClick: async () => {
              const undo = await setProgress(id, chapters, n);
              showToast(`Reprise après le chapitre ${formatChapter(n)}`, undo);
            },
          },
        ])
      : add();
  const seriesMenu = () =>
    item &&
    openActions(title, [
      ...(item.entry.manual ? [{ label: 'Modifier la série', onClick: () => navigate(`/ajouter?modifier=${encodeURIComponent(id)}`) }] : []),
      item.entry.mark === 'paused'
        ? { label: 'Reprendre le compte à rebours', onClick: async () => void (await setMark(id, null)) }
        : { label: 'Indiquer qu’elle est en pause', onClick: async () => void (await setMark(id, 'paused')) },
      item.entry.mark === 'finished'
        ? { label: 'Elle n’est pas finie', onClick: async () => void (await setMark(id, null)) }
        : { label: 'Indiquer qu’elle est finie', onClick: async () => void (await setMark(id, 'finished')) },
      {
        label: 'Retirer de ma bibliothèque',
        destructive: true,
        onClick: async () => {
          const undo = await removeSeries(id);
          onBack();
          showToast('Série retirée', undo);
        },
      },
    ]);

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between bg-header px-1.5" style={{ paddingTop: 'calc(var(--safe-top) + 4px)', height: 'calc(var(--safe-top) + 52px)' }}>
        <button type="button" aria-label="Retour" onClick={onBack} className="grid h-11 w-11 rotate-180 place-items-center text-ink"><IconChevronRight size={22} /></button>
        <div className="flex">
          <button type="button" aria-label="Favori" aria-pressed={!!item?.favorite} onClick={() => void toggleFavorite()} className={`press grid h-11 w-11 place-items-center ${item?.favorite ? 'text-accent' : 'text-ink'}`}>
            <IconHeart size={25} fill={item?.favorite ? 'currentColor' : 'none'} />
          </button>
          {item && <button type="button" aria-label="Options de la série" onClick={seriesMenu} className="grid h-11 w-11 place-items-center text-ink"><IconMore size={22} /></button>}
        </div>
      </header>
      <div ref={scroller} className="scroll-y min-h-0 flex-1" style={{ paddingBottom: 'calc(var(--safe-bottom) + 24px)' }}>
        <div className="bg-header px-page pb-5">
          <div className="flex gap-4">
            <Cover title={title} meta={meta} className="h-[168px] w-[112px] shrink-0 rounded-[8px]" />
            <div className="flex min-w-0 flex-1 flex-col">
              <h1 className="line-clamp-4 text-[21px] font-extrabold leading-[25px] text-ink">{title}</h1>
              <p className="tnum mt-2 text-[13px] text-ink-2">
                {chapters.length} chapitres en français · {statusLabel({ finished, paused })}
              </p>
              {!finished && (
                <p className="tnum mt-1 text-[13px] text-ink-2">
                  {next ? (
                    <>
                      Chapitre {formatChapter(next.chapter)} <strong className="font-bold text-ink">{countdown(next.day, next.at)}</strong> ({SOURCE_LABEL[next.source].toLowerCase()})
                    </>
                  ) : paused ? 'Pas de date : série en pause' : 'Prochain chapitre : date inconnue'}
                </p>
              )}
              {item && (
                <div className="mt-auto">
                  <div className="h-1.5 overflow-hidden rounded-full bg-progress-track"><div className="h-full bg-green" style={{ width: `${chapters.length ? (readCount / chapters.length) * 100 : 0}%` }} /></div>
                  <p className="tnum mt-1.5 text-[13px] font-bold text-ink">{readCount} / {chapters.length} lus</p>
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            {!item && <Button className="flex-1" onClick={add}>Ajouter</Button>}
            {item && item.unread.length > 0 && (
              <Button className="tnum flex-1" onClick={async () => { const n = item.unread[0]!; showToast(`Chapitre ${formatChapter(n)} lu`, await markRead(id, [n])); }}>
                J’ai lu le {formatChapter(item.unread[0]!)}
              </Button>
            )}
            {meta?.link && (
              <a href={meta.link.url} target="_blank" rel="noreferrer" className="press grid h-11 flex-1 place-items-center rounded-card bg-chip px-3 text-center text-[14px] font-bold text-ink">
                Lire sur {meta.link.site}
              </a>
            )}
          </div>
          {item && chapters.length > 0 && (
            <button type="button" onClick={() => openProgressSheet({ id, chapters })} className="press mt-2 h-11 w-full rounded-card text-[14px] font-bold text-ink" style={{ boxShadow: 'inset 0 0 0 1px var(--c-divider)' }}>
              J’en suis à un autre chapitre
            </button>
          )}
          {themes.length > 0 && <p className="mt-4 text-[13px] font-semibold text-ink-2">{themes.map((t) => t.label).join(' · ')}</p>}
          {summary.data ? (
            <div className="mt-2">
              <p className={`whitespace-pre-line text-[14px] leading-[21px] text-ink ${more ? '' : 'line-clamp-4'}`}>{summary.data}</p>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-ink-2">Résumé traduit automatiquement</span>
                <button type="button" onClick={() => setMore(!more)} className="h-11 pl-4 text-[13px] font-bold text-ink">{more ? 'Réduire' : 'Lire la suite'}</button>
              </div>
            </div>
          ) : (
            meta?.summary && <p className="mt-2 text-[13px] text-ink-2">{summary.isError ? 'Résumé français indisponible pour le moment.' : 'Traduction du résumé…'}</p>
          )}
        </div>

        <div className="flex items-center justify-between px-page pt-4">
          <h2 className="text-[17px] font-extrabold text-ink">Chapitres</h2>
          <button type="button" onClick={() => setOldestFirst(!oldestFirst)} className="h-11 pl-4 text-[13px] font-bold text-ink-2">{oldestFirst ? 'Du premier au dernier' : 'Du dernier au premier'}</button>
        </div>
        <div ref={list} className="relative mx-page" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map((v) => {
            const n = rows[v.index]!;
            const read = item?.read.has(n) ?? false;
            const day = dateOf(n);
            return (
              <div key={n} className="absolute inset-x-0 flex items-center" style={{ height: ROW, transform: `translateY(${v.start - virtual.options.scrollMargin}px)`, boxShadow: 'inset 0 -1px 0 var(--c-divider)' }}>
                <button type="button" onClick={() => chapterMenu(n)} className="flex h-full min-w-0 flex-1 flex-col justify-center text-left">
                  <span className={`tnum text-[15px] font-bold ${read ? 'text-ink-3' : 'text-ink'}`}>Chapitre {formatChapter(n)}</span>
                  {day && <span className="tnum text-[12px] text-ink-2">{formatDay(day)}</span>}
                </button>
                <CheckButton checked={read} onToggle={() => void toggle(n)} size={36} label={`Chapitre ${formatChapter(n)} : ${read ? 'lu, décocher' : 'marquer comme lu'}`} />
              </div>
            );
          })}
        </div>
        {!item?.entry.manual && <p className="px-page pt-4 text-[11px] leading-4 text-ink-2">Les dates antérieures à 2026 ne sont pas connues.</p>}
      </div>
    </div>
  );
}
