import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export interface AppUpdate {
  /** Une nouvelle version est téléchargée et attend l'accord de l'utilisateur. */
  available: boolean;
  /** L'app peut s'ouvrir sans réseau. */
  offlineReady: boolean;
  install: () => void;
}

export function useAppUpdate(): AppUpdate {
  const registration = useRef<ServiceWorkerRegistration>(undefined);
  const [offlineReady, setOfflineReady] = useState(false);
  const {
    needRefresh: [available],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registered) => {
      registration.current = registered;
    },
  });

  useEffect(() => {
    void navigator.serviceWorker?.ready.then(() => setOfflineReady(true));
    // Une app installée reste ouverte des jours : on cherche une mise à jour à chaque retour.
    const check = () => {
      if (!document.hidden) registration.current?.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  return { available, offlineReady, install: () => void updateServiceWorker(true) };
}
