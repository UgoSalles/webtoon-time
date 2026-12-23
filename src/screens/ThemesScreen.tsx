import { ThemePicker } from '../components/ThemePicker';
import { Button } from '../components/Screen';
import { useUi } from '../store/ui';

/** Choix des thèmes : au premier lancement, puis depuis l'onglet Sorties. */
export function ThemesScreen({ first, onDone }: { first: boolean; onDone: () => void }) {
  const liked = useUi((s) => s.liked);
  return (
    <div className="absolute inset-0 z-[60] flex flex-col bg-background" style={{ paddingTop: 'calc(var(--safe-top) + 32px)', paddingBottom: 'calc(var(--safe-bottom) + 16px)' }}>
      <div className="scroll-y min-h-0 flex-1 px-page">
        <h1 className="text-[28px] font-extrabold leading-[33px] text-ink">Qu’est-ce que tu aimes lire ?</h1>
        <p className="mb-6 mt-3 text-[14px] leading-[21px] text-ink-2">L’onglet Sorties ne montrera que ces thèmes. Un deuxième appui exclut un thème, un troisième l’efface.</p>
        <ThemePicker />
      </div>
      <div className="px-page pt-4">
        <Button className="w-full" onClick={onDone}>{!first ? 'Terminé' : liked.length ? 'Commencer' : 'Choisir plus tard'}</Button>
      </div>
    </div>
  );
}
