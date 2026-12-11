/// <reference types="vite-plugin-pwa/client" />
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const isTestEnv =
  import.meta.env.MODE === 'test' ||
  Boolean((import.meta.env as Record<string, unknown>).VITEST);

if (!isTestEnv && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({ immediate: true });
    })
    .catch(() => {
      // Service worker registration is optional if unavailable in current context.
    });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
