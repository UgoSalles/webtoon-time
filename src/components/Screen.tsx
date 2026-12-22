import type { ReactNode } from 'react';
import { IconChevronRight } from './Icons';

/** Gabarit d'écran : en-tête fixe, contenu défilant. */
export function Screen({
  title,
  onBack,
  action,
  below,
  tabs = true,
  children,
}: {
  title: string;
  onBack?: () => void;
  action?: ReactNode;
  /** Sous l'en-tête, fixe (onglets, recherche). */
  below?: ReactNode;
  /** Laisse la place de la barre d'onglets. */
  tabs?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col bg-background">
      <header className="shrink-0 bg-header" style={{ paddingTop: 'calc(var(--safe-top) + 4px)', boxShadow: below ? undefined : 'inset 0 -1px 0 var(--c-divider)' }}>
        <div className="flex h-12 items-center gap-1 px-page">
          {onBack && (
            <button type="button" aria-label="Retour" onClick={onBack} className="-ml-3 grid h-11 w-11 rotate-180 place-items-center text-ink">
              <IconChevronRight size={22} />
            </button>
          )}
          <h1 className="min-w-0 flex-1 truncate text-[20px] font-extrabold text-ink">{title}</h1>
          {action}
        </div>
        {below}
      </header>
      <div className="scroll-y min-h-0 flex-1" style={{ paddingBottom: `calc(${tabs ? 'var(--tabbar-h) + ' : ''}var(--safe-bottom) + 24px)` }}>
        {children}
      </div>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-8 pt-20 text-center">
      <h2 className="text-[18px] font-bold text-ink">{title}</h2>
      <p className="mt-2 text-[14px] leading-[20px] text-ink-2">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const styles = { primary: 'bg-accent text-black', quiet: 'bg-chip text-chip-text', plain: 'bg-surface text-ink shadow-card' };

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof styles }) {
  return <button type="button" {...props} className={`press h-11 rounded-card px-4 text-[14px] font-bold disabled:opacity-40 ${styles[variant]} ${className}`} />;
}
