import type { SeriesMeta } from '../api/anilist';
import { Poster } from './Poster';

const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** Couverture d'une série ; à défaut, son titre sur un fond coloré stable. */
export const Cover = ({ title, meta, className, showTitle = true }: { title: string; meta: SeriesMeta | null | undefined; className?: string; showTitle?: boolean }) => (
  <Poster title={title} src={meta?.cover} color={meta?.color} hue={hueOf(title)} showTitle={showTitle} className={className}>
    <span className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgba(128,128,128,0.18)', borderRadius: 'inherit' }} />
  </Poster>
);
