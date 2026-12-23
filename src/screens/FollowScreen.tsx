import { useEffect, useRef, useState } from 'react';
import { openProgressSheet } from '../components/AddFlow';
import { CheckButton } from '../components/CheckButton';
import { Badge, SectionChip } from '../components/Chips';
import { Cover } from '../components/Cover';
import { IconHeart, IconPlus } from '../components/Icons';
import { Button, Empty, Screen } from '../components/Screen';
import { markRead } from '../lib/actions';
import { countdown } from '../lib/dates';
import { useLibrary, type LibraryItem } from '../lib/library';
import { formatChapter, SOURCE_LABEL } from '../lib/series';
import { showToast } from '../store/toast';

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Titre d'une série, précédé d'un cœur si elle est en favori. */
const Title = ({ item, className }: { item: LibraryItem; className: string }) => (
  <span className={`flex min-w-0 items-center gap-1 ${className}`}>
    {item.favorite && <IconHeart size={13} fill="currentColor" role="img" aria-label="Favori" className="shrink-0 text-accent" />}
    <span className="truncate">{item.title}</span>
  </span>
);

function Behind({ item, onOpen }: { item: LibraryItem; onOpen: () => void }) {
  const next = item.unread[0]!;
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const check = () => {
    if (done) return;
    setDone(true); // le rond passe au vert, puis la carte avance d'un chapitre
    timer.current = setTimeout(async () => {
      const undo = await markRead(item.id, [next]);
      setDone(false);
      showToast(`Chapitre ${formatChapter(next)} lu`, undo);
    }, 320);
  };
  return (
    <div className="shadow-card relative flex h-[104px] overflow-hidden rounded-card bg-surface">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 text-left">
        <Cover title={item.title} meta={item.meta} showTitle={false} className="h-full w-[74px] shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 pl-3.5 pr-[64px]">
          <Title item={item} className="text-[13px] font-semibold text-ink-2" />
          <span className="tnum text-[18px] font-extrabold leading-6 text-ink">Chapitre {formatChapter(next)}</span>
          <span className="flex items-center gap-2 text-[13px] text-ink-2">
            <span className="tnum whitespace-nowrap">{item.fresh > 0 ? `${item.unread.length} à lire` : plural(item.unread.length, 'chapitre à lire', 'chapitres à lire')}</span>
            {item.fresh > 0 && <Badge kind="new">{plural(item.fresh, 'nouveau', 'nouveaux')}</Badge>}
          </span>
        </span>
      </button>
      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        <CheckButton checked={done} onToggle={check} size={40} label={`Marquer le chapitre ${formatChapter(next)} de ${item.title} comme lu`} />
      </div>
    </div>
  );
}

function UpToDate({ item, onOpen }: { item: LibraryItem; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="shadow-card press flex h-[76px] w-full overflow-hidden rounded-card bg-surface text-left">
      <Cover title={item.title} meta={item.meta} showTitle={false} className="h-full w-[54px] shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3.5">
        <Title item={item} className="text-[14px] font-bold text-ink" />
        <span className="tnum text-[13px] text-ink-2">
          {item.next ? `Chapitre ${formatChapter(item.next.chapter)}` : `À jour au ${formatChapter(item.chapters.at(-1) ?? 0)}`}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end justify-center gap-0.5 pr-3.5">
        <span className="tnum text-[14px] font-bold text-ink">{item.next ? countdown(item.next.day, item.next.at) : item.paused ? 'En pause' : 'Date inconnue'}</span>
        {item.next && <span className="text-[11px] text-ink-2">{SOURCE_LABEL[item.next.source]}</span>}
      </span>
    </button>
  );
}

function ToStart({ item, onOpen }: { item: LibraryItem; onOpen: () => void }) {
  return (
    <div className="shadow-card flex h-[76px] items-center overflow-hidden rounded-card bg-surface pr-3">
      <button type="button" onClick={onOpen} className="flex h-full min-w-0 flex-1 text-left">
        <Cover title={item.title} meta={item.meta} showTitle={false} className="h-full w-[54px] shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3.5">
          <Title item={item} className="text-[14px] font-bold text-ink" />
          <span className="tnum text-[13px] text-ink-2">{plural(item.chapters.length, 'chapitre', 'chapitres')}</span>
        </span>
      </button>
      {item.chapters.length > 0 && (
        <Button variant="quiet" className="shrink-0 !px-3 !text-[13px]" aria-label={`Indiquer où j’en suis dans ${item.title}`} onClick={() => openProgressSheet(item)}>
          J’en suis à…
        </Button>
      )}
    </div>
  );
}

export function FollowScreen({ onOpen, onAdd }: { onOpen: (id: string) => void; onAdd: () => void }) {
  const { items, ready } = useLibrary();
  const reading = items.filter((i) => i.shelf === 'reading');
  const behind = reading
    .filter((i) => i.unread.length)
    .sort((a, b) => Number(b.fresh > 0) - Number(a.fresh > 0) || (b.entry.lastReadAt ?? 0) - (a.entry.lastReadAt ?? 0));
  const upToDate = reading.filter((i) => !i.unread.length).sort((a, b) => (a.next?.day ?? '9').localeCompare(b.next?.day ?? '9') || a.title.localeCompare(b.title, 'fr'));
  const toStart = items.filter((i) => i.shelf === 'later').sort((a, b) => b.entry.addedAt - a.entry.addedAt);
  const fresh = behind.reduce((n, i) => n + i.fresh, 0);
  const row = (i: LibraryItem) => {
    const Row = i.shelf === 'later' ? ToStart : i.unread.length ? Behind : UpToDate;
    return <Row key={i.id} item={i} onOpen={() => onOpen(i.id)} />;
  };
  // Les favoris passent en tête de liste, quel que soit leur état ; chaque série n'apparaît qu'une fois.
  const others = (list: LibraryItem[]) => list.filter((i) => !i.favorite);
  const sections: [string, LibraryItem[]][] = [
    ['Favoris', [...behind, ...upToDate, ...toStart].filter((i) => i.favorite)],
    ['À lire', others(behind)],
    ['À jour', others(upToDate)],
    ['À commencer', others(toStart)],
  ];
  return (
    <Screen
      title="À suivre"
      action={
        <button type="button" aria-label="Ajouter une série" onClick={onAdd} className="-mr-2 grid h-11 w-11 place-items-center text-ink">
          <IconPlus size={26} />
        </button>
      }
    >
      {ready && reading.length === 0 && (
        <Empty title="Aucune lecture en cours" action={<Button onClick={onAdd}>Ajouter une série</Button>}>
          Indique ton dernier chapitre lu. Les nouveaux chapitres français arriveront ici tout seuls.
        </Empty>
      )}
      <div className="space-y-3 px-page pt-4">
        {fresh > 0 && (
          <p className="rounded-card bg-accent px-3.5 py-2.5 text-[13px] font-bold text-black">
            {plural(fresh, 'nouveau chapitre', 'nouveaux chapitres')} depuis ta dernière visite
          </p>
        )}
        {sections.map(
          ([label, list]) =>
            list.length > 0 && (
              <section key={label} className="space-y-3">
                <h2 className="flex justify-center pt-1"><SectionChip>{label}</SectionChip></h2>
                {list.map(row)}
              </section>
            ),
        )}
      </div>
    </Screen>
  );
}
