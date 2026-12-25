import { useEffect, useLayoutEffect, useRef } from 'react';
import { useRoute, type Route } from './router';
import { HomeScreen } from './screens/HomeScreen';
import { ItemScreen } from './screens/ItemScreen';
import { LocationsScreen } from './screens/LocationsScreen';
import { ScanScreen } from './screens/ScanScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TabBar } from './ui/TabBar';
import { ToastProvider } from './ui/Toast';
import styles from './ui/ui.module.css';
import { useAppUpdate, type AppUpdate } from './useAppUpdate';
import { StockContext, useStockData } from './useStock';

/** Les deux listes retrouvent leur position au retour, les autres écrans partent du haut. */
function useScrollPosition(screen: Route['screen'], loaded: boolean) {
  const positions = useRef<Partial<Record<Route['screen'], number>>>({});
  useLayoutEffect(() => {
    if (loaded) window.scrollTo(0, positions.current[screen] ?? 0);
  }, [screen, loaded]);
  useEffect(() => {
    if (screen !== 'home' && screen !== 'locations') return;
    const save = () => {
      positions.current[screen] = window.scrollY;
    };
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [screen]);
}

function Screen({ route, update }: { route: Route; update: AppUpdate }) {
  switch (route.screen) {
    case 'home':
      return <HomeScreen />;
    case 'locations':
      return <LocationsScreen />;
    case 'scan':
      return <ScanScreen />;
    case 'settings':
      return <SettingsScreen update={update} />;
    case 'item':
      return <ItemScreen key={route.id} id={route.id} />;
  }
}

export function App() {
  const route = useRoute();
  const stock = useStockData();
  const update = useAppUpdate();
  useScrollPosition(route.screen, Boolean(stock));
  if (!stock) return null;

  // Pas de bandeau sur les écrans de saisie : la mise à jour recharge l'app.
  const canUpdate = update.available && route.screen !== 'scan' && route.screen !== 'item';

  return (
    <StockContext value={stock}>
      <ToastProvider>
        <main className={styles.page}>
          {canUpdate && (
            <div className={styles.banner}>
              <strong>Nouvelle version disponible</strong>
              <button onClick={update.install}>Mettre à jour</button>
            </div>
          )}
          <Screen route={route} update={update} />
        </main>
        <TabBar current={route.screen} />
      </ToastProvider>
    </StockContext>
  );
}
