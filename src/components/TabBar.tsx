import { NavLink } from 'react-router-dom';
import { IconBook, IconClock, IconGear, IconSpark } from './Icons';
import { layout } from '../theme';

/** Barre d'onglets basse fixe. */
const items = [
  { to: '/', label: 'À suivre', Icon: IconClock, end: true },
  { to: '/sorties', label: 'Sorties', Icon: IconSpark, end: false },
  { to: '/bibliotheque', label: 'Bibliothèque', Icon: IconBook, end: false },
  { to: '/reglages', label: 'Réglages', Icon: IconGear, end: false },
] as const;

export function TabBar() {
  return (
    <nav
      className="absolute inset-x-0 bottom-0 z-20 flex bg-tab-bar"
      style={{
        height: `calc(${layout.tabBarHeight}px + var(--safe-bottom))`,
        paddingBottom: 'var(--safe-bottom)',
        boxShadow: 'inset 0 1px 0 var(--c-divider)',
      }}
    >
      {items.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center justify-center gap-0.5 ${isActive ? 'text-tab-icon-active' : 'text-tab-icon-inactive'}`
          }
        >
          {({ isActive }) => (
            <>
              <Icon size={layout.tabBarIconSize} strokeWidth={isActive ? 1.9 : 1.5} className="-my-1" />
              <span className={`text-tab-bar-label ${isActive ? '!font-bold' : ''}`}>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
