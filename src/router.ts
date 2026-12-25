import { useMemo, useSyncExternalStore } from 'react';

export type Route =
  | { screen: 'home' }
  | { screen: 'locations' }
  | { screen: 'scan' }
  | { screen: 'settings' }
  | { screen: 'item'; id: string };

export const LINKS = {
  home: '#/',
  locations: '#/emplacements',
  scan: '#/scan',
  settings: '#/reglages',
  item: (id: string) => `#/exemplaire/${encodeURIComponent(id)}`,
};

export function parseRoute(hash: string): Route {
  const [screen, id] = hash.replace(/^#\/?/, '').split('/');
  if (screen === 'emplacements') return { screen: 'locations' };
  if (screen === 'scan') return { screen: 'scan' };
  if (screen === 'reglages') return { screen: 'settings' };
  if (screen === 'exemplaire' && id) return { screen: 'item', id: decodeURIComponent(id) };
  return { screen: 'home' };
}

let hasNavigated = false;

function subscribe(onChange: () => void): () => void {
  const listener = () => {
    hasNavigated = true;
    onChange();
  };
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return useMemo(() => parseRoute(hash), [hash]);
}

/** Retour à l'écran précédent, ou à l'accueil si l'app s'est ouverte ici. */
export function goBack(): void {
  if (hasNavigated) window.history.back();
  else window.location.replace(LINKS.home);
}
