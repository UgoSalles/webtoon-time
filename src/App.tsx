import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, LazyMotion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import { fetchMissingMeta } from './api/anilist';
import { SheetHost } from './components/Sheet';
import { StackLayer } from './components/StackLayer';
import { TabBar } from './components/TabBar';
import { ToastHost } from './components/Toast';
import { useLibrary } from './lib/library';
import { AddScreen } from './screens/AddScreen';
import { FollowScreen } from './screens/FollowScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { ReleasesScreen } from './screens/ReleasesScreen';
import { SeriesScreen } from './screens/SeriesScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ThemesScreen } from './screens/ThemesScreen';
import { useUi } from './store/ui';

type Tab = '/' | '/sorties' | '/bibliotheque' | '/reglages';
const TABS: Tab[] = ['/', '/sorties', '/bibliotheque', '/reglages'];
const loadMotion = () => import('./motionFeatures').then((m) => m.default);

/** Onglet gardé monté mais invisible, pour conserver sa position de défilement. */
const TabLayer = ({ active, children }: { active: boolean; children: ReactNode }) => (
  <div className="absolute inset-0" style={{ visibility: active ? 'visible' : 'hidden' }} inert={!active}>
    {children}
  </div>
);

/** Cherche en arrière-plan les couvertures et thèmes des séries de la bibliothèque. */
function useLibraryMeta() {
  const { items } = useLibrary();
  const wanted = items.filter((i) => !i.entry.manual).map((i) => ({ id: i.id, title: i.title }));
  const key = wanted.map((w) => w.id).sort().join();
  useQuery({
    queryKey: ['meta-bibliotheque', key],
    enabled: wanted.length > 0,
    staleTime: Infinity,
    queryFn: async () => {
      await fetchMissingMeta(wanted);
      return true;
    },
  });
}

export function App() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { onboarded, finishOnboarding } = useUi();
  const [pickingThemes, setPickingThemes] = useState(false);
  useLibraryMeta();

  const seriesId = matchPath('/serie/:id', pathname)?.params.id;
  const adding = pathname === '/ajouter';
  const editId = new URLSearchParams(search).get('modifier');
  // Sous une fiche, l'onglet précédent reste affiché.
  const tabRef = useRef<Tab>('/');
  if (!seriesId && !adding) tabRef.current = TABS.find((t) => t === pathname) ?? '/';
  const tab = tabRef.current;
  const [visited, setVisited] = useState<Tab[]>([tab]);
  useEffect(() => setVisited((v) => (v.includes(tab) ? v : [...v, tab])), [tab]);

  const open = (id: string) => navigate(`/serie/${encodeURIComponent(id)}`);
  const add = () => navigate('/ajouter');
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }));

  const screens: Record<Tab, ReactNode> = {
    '/': <FollowScreen onOpen={open} onAdd={add} />,
    '/sorties': <ReleasesScreen onOpen={open} onThemes={() => setPickingThemes(true)} />,
    '/bibliotheque': <LibraryScreen onOpen={open} onAdd={add} />,
    '/reglages': <SettingsScreen />,
  };
  return (
    <LazyMotion features={loadMotion} strict>
      <div className="absolute inset-0 overflow-hidden bg-background">
        {TABS.map((t) => (visited.includes(t) || t === tab) && <TabLayer key={t} active={t === tab}>{screens[t]}</TabLayer>)}
        <TabBar />
        <AnimatePresence>
          {adding && (
            <StackLayer key="ajouter" onBack={back} z={30}>
              <AddScreen editId={editId} onBack={back} onOpen={open} />
            </StackLayer>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {seriesId && (
            <StackLayer key={seriesId} onBack={back} z={40}>
              <SeriesScreen id={seriesId} onBack={back} />
            </StackLayer>
          )}
        </AnimatePresence>
        {!onboarded ? <ThemesScreen first onDone={finishOnboarding} /> : pickingThemes && <ThemesScreen first={false} onDone={() => setPickingThemes(false)} />}
        <ToastHost />
        <SheetHost />
      </div>
    </LazyMotion>
  );
}
