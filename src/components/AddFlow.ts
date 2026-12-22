import { addSeries } from '../lib/actions';
import { openActions, useSheet } from '../store/sheet';
import { showToast } from '../store/toast';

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
          useSheet.getState().open({
            kind: 'prompt',
            title: `Dernier chapitre lu (sur ${last})`,
            placeholder: 'Par exemple 185',
            inputMode: 'decimal',
            submitLabel: 'Ajouter',
            onSubmit: (value) => {
              const n = Number(value.replace(',', '.'));
              if (!Number.isFinite(n) || n < 0) return showToast('Écris un numéro de chapitre.');
              return add(n, n > 0 ? `Ajoutée, lue jusqu’au ${Math.min(n, last)}` : 'Ajoutée à lire');
            },
          }),
      },
      { label: 'Je suis à jour', onClick: () => add(last, 'Ajoutée, tout est lu') },
      { label: 'À lire plus tard', onClick: () => add(0, 'Ajoutée à lire') },
    ],
    `${last} chapitres en français`,
  );
}
