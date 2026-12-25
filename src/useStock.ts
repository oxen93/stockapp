import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { db } from './db/database';
import { toLocalDate } from './domain/dates';
import { buildEntries, type StockEntry } from './domain/stock';
import type { Item, LocalDate, Location, Product, Settings } from './domain/types';

export interface Stock {
  products: Product[];
  items: Item[];
  /** Dans l'ordre d'affichage. */
  locations: Location[];
  settings: Settings;
  entries: StockEntry[];
  today: LocalDate;
}

export const StockContext = createContext<Stock | undefined>(undefined);

export function useStock(): Stock {
  const stock = useContext(StockContext);
  if (!stock) throw new Error('StockContext manquant');
  return stock;
}

/** Jour courant, remis à jour à minuit et au retour dans l'app. */
function useToday(): LocalDate {
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  useEffect(() => {
    const update = () => setToday(toLocalDate(new Date()));
    const timer = setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}

/** Tout le stock, relu à chaque modification de la base. Absent pendant le chargement. */
export function useStockData(): Stock | undefined {
  const today = useToday();
  const data = useLiveQuery(() =>
    db.transaction('r', db.products, db.items, db.locations, db.settings, async () => ({
      products: await db.products.toArray(),
      items: await db.items.toArray(),
      locations: await db.locations.orderBy('order').toArray(),
      settings: (await db.settings.get('settings')) ?? { id: 'settings' as const, reminderHour: 18 },
    })),
  );
  return useMemo(
    () => data && { ...data, today, entries: buildEntries(data.items, data.products, data.locations, today) },
    [data, today],
  );
}
