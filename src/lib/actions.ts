import { db, type EntryRow } from './db';
import type { ManualSchedule } from './series';

const newEntry = (id: string, title: string, seen: number, manual?: ManualSchedule): EntryRow => ({
  id,
  title,
  addedAt: Date.now(),
  lastReadAt: null,
  seen,
  mark: null,
  ...(manual && { manual }),
});

/** Coche des chapitres. Renvoie de quoi annuler exactement ce qui vient d'être coché. */
export async function markRead(id: string, chapters: number[]) {
  const before = await db.entries.get(id);
  const already = new Set((await db.read.where('id').equals(id).toArray()).map((r) => r.n));
  const added = chapters.filter((n) => !already.has(n));
  const at = Date.now();
  await db.transaction('rw', db.read, db.entries, async () => {
    await db.read.bulkPut(added.map((n) => ({ id, n, at })));
    await db.entries.update(id, { lastReadAt: at });
  });
  return async () => {
    await db.transaction('rw', db.read, db.entries, async () => {
      await db.read.bulkDelete(added.map((n) => [id, n] as [string, number]));
      await db.entries.update(id, { lastReadAt: before?.lastReadAt ?? null });
    });
  };
}

/** Place la lecture juste après le chapitre `upTo` : coche jusque-là, décoche la suite. Renvoie de quoi annuler. */
export async function setProgress(id: string, chapters: number[], upTo: number) {
  const later = (await db.read.where('id').equals(id).toArray()).filter((r) => r.n > upTo);
  await db.read.bulkDelete(later.map((r) => [id, r.n] as [string, number]));
  const undo = await markRead(id, chapters.filter((n) => n <= upTo));
  return async () => {
    await undo();
    await db.read.bulkPut(later);
  };
}

export const markUnread = (id: string, chapters: number[]) => db.read.bulkDelete(chapters.map((n) => [id, n] as [string, number]));

/** Ajoute une série ; `readUpTo` coche tous les chapitres jusqu'à ce numéro. */
export async function addSeries(id: string, title: string, chapters: number[], readUpTo: number, manual?: ManualSchedule) {
  await db.entries.put(newEntry(id, title, chapters.at(-1) ?? 0, manual));
  const read = chapters.filter((n) => n <= readUpTo);
  if (read.length) await markRead(id, read);
}

/** Retire une série et sa progression. Renvoie de quoi tout remettre. */
export async function removeSeries(id: string) {
  const entry = await db.entries.get(id);
  const read = await db.read.where('id').equals(id).toArray();
  await db.transaction('rw', db.entries, db.read, async () => {
    await db.entries.delete(id);
    await db.read.where('id').equals(id).delete();
  });
  return async () => {
    if (entry) await db.entries.put(entry);
    await db.read.bulkPut(read);
  };
}

export const setFavorite = (id: string, favorite: boolean) => db.entries.update(id, { favorite });
export const setMark = (id: string, mark: EntryRow['mark']) => db.entries.update(id, { mark });
export const setManual = (id: string, title: string, manual: ManualSchedule) => db.entries.update(id, { title, manual });
