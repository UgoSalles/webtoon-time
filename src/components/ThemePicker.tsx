import { THEMES } from '../lib/themes';
import { useUi } from '../store/ui';

/** Choix des thèmes : un appui pour choisir, un deuxième pour exclure, un troisième pour effacer. */
export function ThemePicker() {
  const { liked, excluded, cycleTheme } = useUi();
  return (
    <div className="flex flex-wrap gap-2">
      {THEMES.map((t) => {
        const state = liked.includes(t.id) ? 'choisi' : excluded.includes(t.id) ? 'exclu' : 'neutre';
        return (
          <button
            key={t.id}
            type="button"
            aria-label={`${t.label} : ${state}`}
            onClick={() => cycleTheme(t.id)}
            className={`press h-10 rounded-full px-3.5 text-[13px] font-bold ${
              state === 'choisi' ? 'bg-accent text-black' : state === 'exclu' ? 'bg-chip text-chip-text line-through opacity-70' : 'bg-surface text-ink shadow-card'
            }`}
          >
            {state === 'choisi' ? '✓ ' : state === 'exclu' ? '✕ ' : ''}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
