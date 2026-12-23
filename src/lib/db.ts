import Dexie, { type EntityTable } from 'dexie';
import type { SeriesMeta } from '../api/anilist';
import type { ManualSchedule } from './series';

/** Une série de ma bibliothèque. L'identifiant est celui du catalogue, ou « m: » + date pour une saisie à la main. */
export interface EntryRow {
  id: string;
  /** Titre gardé pour l'affichage même si la série disparaît du catalogue. */
  title: string;
  addedAt: number;
  lastReadAt: number | null;
  /** Dernier chapitre connu à la visite précédente : sert à signaler les nouveaux. */
  seen: number;
  /** Mise en pause ou déclarée terminée par l'utilisateur. */
  mark: 'paused' | 'finished' | null;
  /** Absent dans les données d'avant l'ajout des favoris. */
  favorite?: boolean;
  manual?: ManualSchedule;
}
export interface ReadRow {
  id: string;
  n: number;
  at: number;
}
export interface HiddenRow {
  id: string;
  title: string;
}
export interface MetaRow {
  id: string;
  /** null : œuvre introuvable sur AniList. */
  meta: SeriesMeta | null;
  fetchedAt: number;
}
export interface CacheRow {
  key: string;
  value: unknown;
  fetchedAt: number;
}

/** Tout reste sur l'appareil : progression, réglages et copie du dernier catalogue valide. */
export const db = new Dexie('webtoon-time') as Dexie & {
  entries: EntityTable<EntryRow, 'id'>;
  read: Dexie.Table<ReadRow, [string, number]>;
  hidden: EntityTable<HiddenRow, 'id'>;
  meta: EntityTable<MetaRow, 'id'>;
  cache: EntityTable<CacheRow, 'key'>;
};

db.version(1).stores({
  entries: 'id, addedAt',
  read: '[id+n], id',
  hidden: 'id',
  meta: 'id',
  cache: 'key',
});
// Au tout premier lancement, les deux mangas suivis sont déjà dans « À lire ».
db.on('populate', (tx) => {
  tx.table('entries').bulkAdd(
    [
      { id: 'one-piece', title: 'One Piece' },
      { id: 'black-clover', title: 'Black Clover' },
    ].map((e, i) => ({ ...e, addedAt: Date.now() - i, lastReadAt: null, seen: 0, mark: null })),
  );
});
