import { useState } from 'react';
import { Cover } from '../components/Cover';
import { IconHeart, IconPlus } from '../components/Icons';
import { Button, Empty, Screen } from '../components/Screen';
import { TopTabs } from '../components/TopTabs';
import { useLibrary, type LibraryItem } from '../lib/library';

const TABS = [
  { id: 'reading', label: 'En cours' },
  { id: 'later', label: 'À commencer' },
  { id: 'done', label: 'Terminées' },
  { id: 'favorite', label: 'Favoris' },
] as const;
type Shelf = LibraryItem['shelf'] | 'favorite';

const EMPTY: Record<Shelf, [string, string]> = {
  later: ['Rien à commencer', 'Les séries que tu ajoutes sans les avoir commencées s’affichent ici.'],
  reading: ['Aucune lecture en cours', 'Une série arrive ici dès que tu coches un premier chapitre.'],
  done: ['Aucune série terminée', 'Une série arrive ici quand elle est finie en français et que tu as tout lu.'],
  favorite: ['Aucun favori', 'Ouvre une série et touche le cœur en haut de sa fiche. Elle s’affichera ici, et en premier dans « À suivre ».'],
};

export const statusLabel = (i: Pick<LibraryItem, 'finished' | 'paused'>) => (i.finished ? 'Série finie' : i.paused ? 'En pause' : 'En cours');

export function LibraryScreen({ onOpen, onAdd }: { onOpen: (id: string) => void; onAdd: () => void }) {
  const { items, ready } = useLibrary();
  const [tab, setTab] = useState<Shelf>('reading');
  const shown = items.filter((i) => (tab === 'favorite' ? i.favorite : i.shelf === tab)).sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  return (
    <Screen
      title="Bibliothèque"
      below={<TopTabs tabs={[...TABS]} active={tab} onChange={setTab} />}
      action={
        <button type="button" aria-label="Ajouter une série" onClick={onAdd} className="-mr-2 grid h-11 w-11 place-items-center text-ink">
          <IconPlus size={26} />
        </button>
      }
    >
      {ready && !shown.length && (
        <Empty title={EMPTY[tab][0]} action={tab !== 'favorite' && <Button onClick={onAdd}>Ajouter une série</Button>}>
          {EMPTY[tab][1]}
        </Empty>
      )}
      <div className="grid grid-cols-3 gap-x-3 gap-y-5 px-page pt-4">
        {shown.map((i) => {
          const total = i.chapters.length;
          const read = total - i.unread.length;
          return (
            <button key={i.id} type="button" onClick={() => onOpen(i.id)} className="press min-w-0 self-start text-left">
              <span className="relative block">
                <Cover title={i.title} meta={i.meta} className="aspect-[2/3] w-full rounded-poster" />
                {i.favorite && (
                  <span role="img" aria-label="Favori" className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-accent">
                    <IconHeart size={16} fill="currentColor" />
                  </span>
                )}
              </span>
              <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-progress-track">
                <span className="block h-full bg-green" style={{ width: `${total ? (read / total) * 100 : 0}%` }} />
              </span>
              <span className="mt-1.5 line-clamp-2 text-[12px] font-bold leading-[15px] text-ink">{i.title}</span>
              <span className="tnum mt-0.5 block text-[12px] text-ink-2">
                {read} / {total} lus
              </span>
              <span className="block text-[11px] text-ink-2">{statusLabel(i)}</span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
