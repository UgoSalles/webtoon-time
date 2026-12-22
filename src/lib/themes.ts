/** Thèmes proposés → genres et étiquettes AniList (en anglais) qui y correspondent. */
export const THEMES = [
  { id: 'action', label: 'Action', match: ['Action'] },
  { id: 'aventure', label: 'Aventure', match: ['Adventure'] },
  { id: 'fantasy', label: 'Fantasy', match: ['Fantasy', 'Magic', 'Urban Fantasy'] },
  { id: 'romance', label: 'Romance', match: ['Romance'] },
  { id: 'reincarnation', label: 'Réincarnation', match: ['Reincarnation', 'Isekai', 'Reverse Isekai'] },
  { id: 'regression', label: 'Retour dans le temps', match: ['Time Manipulation', 'Time Loop', 'Time Skip', 'Age Regression', 'Rebirth'] },
  { id: 'systeme', label: 'Système et niveaux', match: ['Video Games', 'Virtual World', 'Dungeon', 'Augmented Reality', 'LitRPG', 'Gaming'] },
  { id: 'arts-martiaux', label: 'Arts martiaux', match: ['Martial Arts', 'Wuxia', 'Cultivation'] },
  { id: 'horreur', label: 'Horreur', match: ['Horror', 'Body Horror', 'Zombie'] },
  { id: 'thriller', label: 'Thriller et mystère', match: ['Thriller', 'Mystery', 'Psychological'] },
  { id: 'comedie', label: 'Comédie', match: ['Comedy'] },
  { id: 'drame', label: 'Drame', match: ['Drama'] },
  { id: 'surnaturel', label: 'Surnaturel', match: ['Supernatural', 'Demons', 'Ghost', 'Vampire', 'Exorcism'] },
  { id: 'sf', label: 'Science-fiction', match: ['Sci-Fi', 'Post-Apocalyptic', 'Cyberpunk'] },
  { id: 'ecole', label: 'Vie scolaire', match: ['School', 'College'] },
  { id: 'quotidien', label: 'Tranche de vie', match: ['Slice of Life', 'Iyashikei'] },
  { id: 'sport', label: 'Sport', match: ['Sports', 'Boxing', 'Baseball', 'Football'] },
  { id: 'noblesse', label: 'Cour et noblesse', match: ['Royal Affairs', 'Villainess', 'Medieval'] },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const themesOf = (labels: string[]) => THEMES.filter((t) => t.match.some((m) => labels.includes(m)));

/** Vrai si la série a au moins un thème choisi et aucun thème exclu. */
export function matchesThemes(labels: string[], liked: string[], excluded: string[]) {
  const ids = themesOf(labels).map((t) => t.id as string);
  return ids.some((id) => liked.includes(id)) && !ids.some((id) => excluded.includes(id));
}
