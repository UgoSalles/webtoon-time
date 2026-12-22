import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { searchWorks } from '../api/anilist';
import { openAddSheet } from '../components/AddFlow';
import { Cover } from '../components/Cover';
import { Button, Screen } from '../components/Screen';
import { addSeries, setManual } from '../lib/actions';
import { parisDay } from '../lib/dates';
import { db } from '../lib/db';
import { useLibrary } from '../lib/library';
import { chaptersOf, manualChapters, manualDate, normalizeTitle } from '../lib/series';
import { useDebounced } from '../lib/useDebounced';
import { showToast } from '../store/toast';

const RHYTHMS = [
  [7, 'Chaque semaine'],
  [10, 'Tous les 10 jours'],
  [14, 'Toutes les 2 semaines'],
  [30, 'Tous les mois'],
  [0, 'Pas de rythme connu'],
] as const;
const field = 'h-12 w-full rounded-card bg-surface px-3 text-[16px] text-ink shadow-card';

function ManualForm({ initialTitle, editId, onDone }: { initialTitle: string; editId: string | null; onDone: (id: string) => void }) {
  const { byId } = useLibrary();
  const editing = editId ? byId.get(editId) : undefined;
  const m = editing?.entry.manual;
  const known = editing?.chapters.at(-1) ?? m?.latest;
  const [title, setTitle] = useState(editing?.title ?? initialTitle);
  const [latest, setLatest] = useState(known === undefined ? '' : String(known));
  const [read, setRead] = useState('');
  const [since, setSince] = useState((m && known !== undefined && manualDate(m, known)) || parisDay());
  const [every, setEvery] = useState<number>(m?.every ?? 7);
  const n = Number(latest);
  const valid = title.trim() && Number.isInteger(n) && n >= 0 && n <= 5000 && latest !== '' && since <= parisDay();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const manual = { latest: n, since, every };
    if (editId) {
      await setManual(editId, title.trim(), manual);
      return onDone(editId);
    }
    const id = `m:${Date.now()}`;
    await addSeries(id, title.trim(), manualChapters(manual), Number(read) || 0, manual);
    showToast('Série ajoutée');
    onDone(id);
  };
  return (
    <form onSubmit={submit} className="space-y-4 px-page pt-4">
      <p className="text-[13px] leading-[19px] text-ink-2">Les chapitres suivants sont ajoutés selon le rythme indiqué. Corrige ici si la série prend du retard.</p>
      <label className="block text-[13px] font-bold text-ink">Titre<input className={`mt-1.5 ${field}`} value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
      <label className="block text-[13px] font-bold text-ink">Dernier chapitre sorti<input className={`mt-1.5 ${field}`} inputMode="numeric" value={latest} onChange={(e) => setLatest(e.target.value.replace(/\D/g, ''))} required /></label>
      <label className="block text-[13px] font-bold text-ink">Sorti le<input type="date" className={`mt-1.5 ${field}`} value={since} max={parisDay()} onChange={(e) => setSince(e.target.value)} required /></label>
      <label className="block text-[13px] font-bold text-ink">
        Rythme de parution
        <select className={`mt-1.5 ${field}`} value={every} onChange={(e) => setEvery(Number(e.target.value))}>
          {RHYTHMS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {!editId && <label className="block text-[13px] font-bold text-ink">Dernier chapitre lu (facultatif)<input className={`mt-1.5 ${field}`} inputMode="numeric" value={read} onChange={(e) => setRead(e.target.value.replace(/\D/g, ''))} /></label>}
      <Button type="submit" disabled={!valid} className="w-full">{editId ? 'Enregistrer' : 'Ajouter la série'}</Button>
    </form>
  );
}

export function AddScreen({ editId, onBack, onOpen }: { editId: string | null; onBack: () => void; onOpen: (id: string) => void }) {
  const { catalogue, byId } = useLibrary();
  const [text, setText] = useState('');
  const [manual, setManualOpen] = useState(!!editId);
  const query = useDebounced(text.trim(), 450);
  const metas = useLiveQuery(() => db.meta.toArray()) ?? [];
  const metaBy = new Map(metas.map((m) => [m.id, m.meta]));
  const all = useMemo(() => Object.values(catalogue?.series ?? {}).map((s) => ({ s, key: normalizeTitle(s.t) })), [catalogue]);
  // AniList connaît les autres titres (français, anglais, coréen) : on s'en sert pour retrouver la série du catalogue.
  const works = useQuery({ queryKey: ['recherche', query], enabled: query.length >= 3, staleTime: Infinity, queryFn: ({ signal }) => searchWorks(query, signal) });

  const results = useMemo(() => {
    const words = normalizeTitle(text).split(' ').filter(Boolean);
    if (!words.length) return [];
    const local = all.filter(({ key }) => words.every((w) => key.includes(w))).map(({ s }) => s);
    const aliases = new Set((works.data ?? []).flatMap((w) => w.titles.map(normalizeTitle)));
    const viaAlias = all.filter(({ key }) => aliases.has(key)).map(({ s }) => s);
    return [...new Set([...local, ...viaAlias])].slice(0, 40);
  }, [all, text, works.data]);

  if (manual) {
    return (
      <Screen title={editId ? 'Modifier la série' : 'Ajouter à la main'} onBack={editId ? onBack : () => setManualOpen(false)} tabs={false}>
        <ManualForm initialTitle={text.trim()} editId={editId} onDone={editId ? onBack : onOpen} />
      </Screen>
    );
  }
  return (
    <Screen
      title="Ajouter une série"
      onBack={onBack}
      tabs={false}
      below={
        <div className="px-page pb-3">
          <input type="search" aria-label="Rechercher un titre" placeholder="Titre français, anglais ou original" value={text} onChange={(e) => setText(e.target.value)} className="h-11 w-full rounded-card bg-chip px-3 text-[16px] text-ink outline-none placeholder:text-ink-2" />
        </div>
      }
    >
      <div className="space-y-2 px-page pt-3">
        {results.map((s) => {
          const mine = byId.has(s.id);
          return (
            <div key={s.id} className="shadow-card flex h-[72px] items-center overflow-hidden rounded-card bg-surface pr-3">
              <button type="button" onClick={() => onOpen(s.id)} className="flex h-full min-w-0 flex-1 items-center text-left">
                <Cover title={s.t} meta={metaBy.get(s.id) ?? works.data?.find((w) => w.titles.some((t) => normalizeTitle(t) === normalizeTitle(s.t)))} showTitle={false} className="h-full w-[48px] shrink-0" />
                <span className="min-w-0 px-3">
                  <span className="line-clamp-2 text-[14px] font-bold leading-[18px] text-ink">{s.t}</span>
                  <span className="tnum text-[12px] text-ink-2">{chaptersOf(s).length} chapitres</span>
                </span>
              </button>
              {mine ? <span className="text-[12px] font-bold text-ink-2">Ajoutée</span> : <Button className="!h-10 !px-3 !text-[13px]" onClick={() => openAddSheet({ id: s.id, title: s.t, chapters: chaptersOf(s) })}>Ajouter</Button>}
            </div>
          );
        })}
        {text.trim() && !results.length && !works.isFetching && <p className="pt-8 text-center text-[14px] text-ink-2">Aucune série de ce nom dans le catalogue français.</p>}
        {works.isFetching && <p className="pt-2 text-center text-[13px] text-ink-2">Recherche des autres titres…</p>}
        <div className="pt-4 text-center">
          <p className="mb-3 text-[13px] text-ink-2">{text.trim() ? 'Ce n’est pas dans la liste ?' : `${all.length} séries sorties en français dans le catalogue.`}</p>
          <Button variant="plain" onClick={() => setManualOpen(true)}>Ajouter à la main</Button>
        </div>
      </div>
    </Screen>
  );
}
