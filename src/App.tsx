import { useCallback, useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './App.module.css';
import { LookupTest, type Scanned } from './components/LookupTest';
import { ReminderTest } from './components/ReminderTest';
import { ScanTest } from './components/ScanTest';

function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/** Vrai dès qu'un service worker actif sert l'app, donc qu'elle s'ouvre hors ligne. */
function useOfflineReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void navigator.serviceWorker?.ready.then(() => setReady(true));
  }, []);
  return ready;
}

export function App() {
  const [scanned, setScanned] = useState<Scanned>();
  const online = useOnline();
  const offlineReady = useOfflineReady();
  const installed = window.matchMedia('(display-mode: standalone)').matches;
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const onCode = useCallback((code: string) => setScanned({ code }), []);

  return (
    <main className={styles.page}>
      <header>
        <h1>Stockapp, page de test</h1>
        <ul className={styles.badges}>
          <li>{online ? 'En ligne' : 'Hors ligne'}</li>
          <li>{installed ? 'Installée' : 'Dans le navigateur'}</li>
          <li>{offlineReady ? 'Prête pour le mode avion' : 'Pas encore prête hors ligne'}</li>
        </ul>
      </header>

      {needRefresh && (
        <div className={styles.banner} role="status">
          Nouvelle version disponible
          <button onClick={() => void updateServiceWorker(true)}>Mettre à jour</button>
        </div>
      )}

      <ScanTest onCode={onCode} />
      <LookupTest scanned={scanned} />
      <ReminderTest />

      <footer>Version {import.meta.env.VITE_APP_VERSION ?? 'locale'}</footer>
    </main>
  );
}
