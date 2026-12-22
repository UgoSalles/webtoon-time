import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, type ReactNode } from 'react';
import { Button, Screen } from '../components/Screen';
import { ThemePicker } from '../components/ThemePicker';
import { exportBackup, parseBackup, restoreBackup } from '../io/backup';
import { formatMoment } from '../lib/dates';
import { db } from '../lib/db';
import { useLibrary } from '../lib/library';
import { openActions } from '../store/sheet';
import { showToast } from '../store/toast';
import { useUi, type ThemePref } from '../store/ui';

const APPEARANCE: [ThemePref, string][] = [['system', 'Système'], ['light', 'Clair'], ['dark', 'Sombre']];

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-2 text-[16px] font-extrabold text-ink">{title}</h2>
    {children}
  </section>
);
const Note = ({ children }: { children: ReactNode }) => <p className="mb-3 text-[13px] leading-[19px] text-ink-2">{children}</p>;

export function SettingsScreen() {
  const { themePref, setThemePref } = useUi();
  const { catalogue, updateOk, updating } = useLibrary();
  const hidden = useLiveQuery(() => db.hidden.count()) ?? 0;
  const file = useRef<HTMLInputElement>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const b = parseBackup(await f.text());
      const run = (mode: 'merge' | 'replace') => async () => {
        await restoreBackup(b, mode);
        showToast('Sauvegarde restaurée');
      };
      openActions(
        'Importer la sauvegarde',
        [
          { label: 'Fusionner avec mes données', onClick: run('merge') },
          { label: 'Remplacer toutes mes données', destructive: true, onClick: run('replace') },
        ],
        `${b.entries.length} séries, ${b.read.length} chapitres lus, du ${formatMoment(b.exportedAt)}`,
      );
    } catch (e) {
      showToast((e as Error).message);
    }
  };

  return (
    <Screen title="Réglages">
      <div className="space-y-8 px-page pt-5">
        <Section title="Mes thèmes">
          <Note>Un appui choisit un thème, un deuxième l’exclut, un troisième l’efface.</Note>
          <ThemePicker />
          {hidden > 0 && (
            <Button variant="quiet" className="mt-3" onClick={() => void db.hidden.clear()}>
              Réafficher {hidden > 1 ? `les ${hidden} séries masquées` : 'la série masquée'}
            </Button>
          )}
        </Section>
        <Section title="Mise à jour des chapitres">
          <Note>
            {catalogue ? `Données du ${formatMoment(catalogue.updatedAt)}.` : 'Aucune donnée pour l’instant.'}
            {updating ? ' Vérification en cours…' : !updateOk ? ' La dernière vérification a échoué : ces données sont les dernières valides.' : ''}
          </Note>
        </Section>
        <Section title="Sauvegarde">
          <Note>Ta progression reste sur ce téléphone. Exporte-la avant de supprimer l’appli ou de changer d’iPhone.</Note>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => void exportBackup()}>Exporter</Button>
            <Button variant="quiet" className="flex-1" onClick={() => file.current?.click()}>Importer</Button>
          </div>
          <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </Section>
        <Section title="Apparence">
          <div className="flex rounded-[10px] bg-chip p-1">
            {APPEARANCE.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={themePref === id} onClick={() => setThemePref(id)} className={`h-10 flex-1 rounded-card text-[13px] font-bold ${themePref === id ? 'bg-surface text-ink shadow-card' : 'text-chip-text'}`}>{label}</button>
            ))}
          </div>
        </Section>
        <Section title="D’où viennent les données">
          <Note>
            Numéros et dates des chapitres français : Anime-sama. Ils peuvent être en avance sur les plateformes officielles. Couvertures, thèmes et résumés : AniList. L’appli ne contient aucun chapitre.
          </Note>
        </Section>
      </div>
    </Screen>
  );
}
