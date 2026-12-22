import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePref = 'system' | 'light' | 'dark';

interface UiState {
  themePref: ThemePref;
  setThemePref: (t: ThemePref) => void;
  /** Thèmes choisis et exclus (écran Sorties). */
  liked: string[];
  excluded: string[];
  /** Un appui : j'aime → exclu → neutre. */
  cycleTheme: (id: string) => void;
  setThemes: (liked: string[], excluded: string[]) => void;
  onboarded: boolean;
  finishOnboarding: () => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      themePref: 'system',
      setThemePref: (themePref) => set({ themePref }),
      liked: [],
      excluded: [],
      cycleTheme: (id) =>
        set((s) => {
          const without = (xs: string[]) => xs.filter((x) => x !== id);
          if (s.liked.includes(id)) return { liked: without(s.liked), excluded: [...s.excluded, id] };
          if (s.excluded.includes(id)) return { excluded: without(s.excluded) };
          return { liked: [...s.liked, id] };
        }),
      setThemes: (liked, excluded) => set({ liked, excluded }),
      onboarded: false,
      finishOnboarding: () => set({ onboarded: true }),
    }),
    { name: 'webtoon-time-ui' },
  ),
);
