/** Jours civils « AAAA-MM-JJ » au fuseau de Paris (changements d'heure compris). */
const DAY_MS = 86400_000;
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });

export const parisDay = (d: Date | number = Date.now()) => dayFmt.format(d);
const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);
export const addDays = (day: string, n: number) => new Date(noon(day) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((noon(to) - noon(from)) / DAY_MS);

export const formatDay = (day: string) =>
  new Date(noon(day)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const formatMoment = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });

/** « dans 6 jours », « demain », « dans 5 h » (si l'heure est connue) ou « aujourd'hui ». */
export function countdown(day: string, at: string | null, now = Date.now()): string {
  if (at) {
    const ms = Date.parse(at) - now;
    if (ms > 0 && ms < DAY_MS) return ms < 3600_000 ? `dans ${Math.max(1, Math.ceil(ms / 60_000))} min` : `dans ${Math.floor(ms / 3600_000)} h`;
  }
  const n = daysBetween(parisDay(now), day);
  return n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`;
}
