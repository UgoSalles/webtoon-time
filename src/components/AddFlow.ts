import { addSeries, setProgress } from '../lib/actions';
import { openActions, useSheet } from '../store/sheet';
import { showToast } from '../store/toast';

const LATER = 'Ajoutée dans « À commencer »';

/** Demande un numéro de chapitre ; `onChapter` ne reçoit qu'un nombre valide. */
function askChapter(last: number, submitLabel: string, onChapter: (n: number) => Promise<void>) {
  useSheet.getState().open({
    kind: 'prompt',
    title: `Dernier chapitre lu (sur ${last})`,
    placeholder: 'Par exemple 185',
    inputMode: 'decimal',
    submitLabel,
    onSubmit: (value) => {
      const n = Number(value.replace(',', '.'));
      if (!Number.isFinite(n) || n < 0) return showToast('Écris un numéro de chapitre.');
      return onChapter(n);
    },
  });
}

/** Pour une série déjà ajoutée : change le dernier chapitre lu. */
export function openProgressSheet({ id, chapters }: { id: string; chapters: number[] }) {
  const last = chapters.at(-1) ?? 0;
  askChapter(last, 'Valider', async (n) => {
    const undo = await setProgress(id, chapters, n);
    showToast(n > 0 ? `Lu jusqu’au chapitre ${Math.min(n, last)}` : 'Aucun chapitre lu', undo);
  });
}

/** Demande où en est la lecture, puis ajoute la série. */
export function openAddSheet({ id, title, chapters }: { id: string; title: string; chapters: number[] }) {
  const last = chapters.at(-1) ?? 0;
  const add = async (upTo: number, message: string) => {
    await addSeries(id, title, chapters, upTo);
    showToast(message);
  };
  openActions(
    title,
    [
      {
        label: 'J’en suis au chapitre…',
        onClick: () =>
          askChapter(last, 'Ajouter', (n) => add(n, n > 0 ? `Ajoutée, lue jusqu’au ${Math.min(n, last)}` : LATER)),
      },
      { label: 'Je suis à jour', onClick: () => add(last, 'Ajoutée, tout est lu') },
      { label: 'Pas encore commencée', onClick: () => add(0, LATER) },
    ],
    `${last} chapitres en français`,
  );
}
