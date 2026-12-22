import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/montserrat/800.css';
import './index.css';
import { App } from './App';
import { LibraryProvider } from './lib/library';
import { ThemeProvider } from './lib/ThemeProvider';

// networkMode « always » : hors connexion, les requêtes répondent depuis IndexedDB au lieu d'être suspendues.
const queryClient = new QueryClient({ defaultOptions: { queries: { networkMode: 'always', retry: false } } });
navigator.storage?.persist?.().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <LibraryProvider>
            <App />
          </LibraryProvider>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
