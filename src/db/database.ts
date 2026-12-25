import Dexie, { type Table } from 'dexie';
import type { Item, Location, Product, Settings } from '../domain/types';

/**
 * La production et les essais partagent la même origine, donc le même stockage : seul le nom
 * de la base les sépare.
 */
export function databaseName(channel: string | undefined): string {
  return channel === 'production' ? 'stockapp' : 'stockapp-dev';
}

/** Numéro du dernier `version(n)` ci-dessous, inscrit dans les sauvegardes. */
export const SCHEMA_VERSION = 1;

const DEFAULT_LOCATIONS = [
  { name: 'Frigo', reminderLeadDays: 1 },
  { name: 'Congélo', reminderLeadDays: 7 },
  { name: 'Placard', reminderLeadDays: 7 },
  { name: 'Salle de bain', reminderLeadDays: 14 },
];

export class StockDatabase extends Dexie {
  declare products: Table<Product, string>;
  declare items: Table<Item, string>;
  declare locations: Table<Location, string>;
  declare settings: Table<Settings, string>;

  constructor(name: string) {
    super(name);

    // Ne jamais modifier une version déjà déployée : ajouter version(n + 1) et son upgrade(),
    // augmenter SCHEMA_VERSION, et compléter migration.test.ts et la lecture des sauvegardes.
    this.version(1).stores({
      products: 'id, &barcode',
      items: 'id, productId, locationId',
      locations: 'id, order',
      settings: 'id',
    });

    // Appelé une seule fois, à la création de la base sur le téléphone.
    this.on('populate', async (transaction) => {
      const locations: Location[] = DEFAULT_LOCATIONS.map((location, order) => ({
        id: crypto.randomUUID(),
        order,
        ...location,
      }));
      const settings: Settings = { id: 'settings', reminderHour: 18 };
      await transaction.table('locations').bulkAdd(locations);
      await transaction.table('settings').add(settings);
    });
  }
}

export const db = new StockDatabase(databaseName(import.meta.env.VITE_CHANNEL));
