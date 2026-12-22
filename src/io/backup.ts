import { db, type EntryRow, type HiddenRow, type ReadRow } from '../lib/db';
import { useUi } from '../store/ui';
import { saveFile } from './files';

const APP = 'webtoon-time';
const VERSION = 1;

export interface Backup {
  app: typeof APP;
  version: number;
  exportedAt: string;
  liked: string[];
  excluded: string[];
  entries: EntryRow[];
  read: ReadRow[];
  hidden: HiddenRow[];
}

export async function exportBackup() {
  const { liked, excluded } = useUi.getState();
  const [entries, read, hidden] = await Promise.all([db.entries.toArray(), db.read.toArray(), db.hidden.toArray()]);
  const b: Backup = { app: APP, version: VERSION, exportedAt: new Date().toISOString(), liked, excluded, entries, read, hidden };
  await saveFile(`webtoon-time-${b.exportedAt.slice(0, 10)}.json`, new Blob([JSON.stringify(b)], { type: 'application/json' }));
}

export function parseBackup(text: string): Backup {
  let b: Backup;
  try {
    b = JSON.parse(text) as Backup;
  } catch {
    throw new Error('Fichier illisible.');
  }
  const valid =
    b?.app === APP &&
    Array.isArray(b.entries) &&
    Array.isArray(b.read) &&
    b.entries.every((e) => typeof e.id === 'string' && typeof e.title === 'string') &&
    b.read.every((r) => typeof r.id === 'string' && typeof r.n === 'number');
  if (!valid) throw new Error('Ce fichier n’est pas une sauvegarde de Webtoon Time.');
  if (b.version > VERSION) throw new Error('Sauvegarde trop récente : mets l’appli à jour.');
  return b;
}

/** « merge » ajoute sans rien écraser ; « replace » efface d'abord les données de l'appareil. */
export async function restoreBackup(b: Backup, mode: 'merge' | 'replace') {
  await db.transaction('rw', db.entries, db.read, db.hidden, async () => {
    if (mode === 'replace') await Promise.all([db.entries.clear(), db.read.clear(), db.hidden.clear()]);
    const known = new Set(await db.entries.toCollection().primaryKeys());
    await db.entries.bulkPut(b.entries.filter((e) => !known.has(e.id)));
    await db.read.bulkPut(b.read);
    await db.hidden.bulkPut(b.hidden ?? []);
  });
  if (mode === 'replace') useUi.getState().setThemes(b.liked ?? [], b.excluded ?? []);
}
