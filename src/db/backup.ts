import { isLocalDate, toLocalDate } from '../domain/dates';
import type { Duration, Item, LocalDate, Location, Product, Settings } from '../domain/types';
import { SCHEMA_VERSION, type StockDatabase } from './database';

export interface Backup {
  app: 'stockapp';
  schema: number;
  exportedAt: string;
  products: Product[];
  items: Item[];
  locations: Location[];
  settings: Settings;
}

/** Message affichable tel quel. */
export class BackupError extends Error {}

export async function createBackup(db: StockDatabase, now: Date): Promise<Backup> {
  return db.transaction('r', db.products, db.items, db.locations, db.settings, async () => ({
    app: 'stockapp' as const,
    schema: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    products: await db.products.toArray(),
    items: await db.items.toArray(),
    locations: await db.locations.orderBy('order').toArray(),
    settings: (await db.settings.get('settings'))!,
  }));
}

export function backupToFile(backup: Backup): File {
  const name = `stockapp-export-${toLocalDate(new Date(backup.exportedAt))}.json`;
  return new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });
}

const BACKUP_INTERVAL_MS = 30 * 86_400_000;

/** Vrai si le stock n'a jamais été exporté, ou s'il l'a été il y a plus de 30 jours. */
export function needsBackup(lastExportAt: string | undefined, itemCount: number, now: Date): boolean {
  if (itemCount === 0) return false;
  return !lastExportAt || now.getTime() - Date.parse(lastExportAt) > BACKUP_INTERVAL_MS;
}

// --- Lecture : tout le fichier est contrôlé avant la moindre écriture. ---

type Reader<T> = (value: unknown, where: string) => T;

function fail(where: string, problem: string): never {
  throw new BackupError(`${where} : ${problem}.`);
}

const readObject: Reader<Record<string, unknown>> = (value, where) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(where, 'contenu illisible');
  return value as Record<string, unknown>;
};

const readText: Reader<string> = (value, where) =>
  typeof value === 'string' && value.trim() !== '' ? value : fail(where, 'texte manquant');

const readDate: Reader<LocalDate> = (value, where) =>
  isLocalDate(value) ? value : fail(where, 'date non valide');

const readTimestamp: Reader<string> = (value, where) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fail(where, 'date non valide');

const readInteger =
  (min: number, max: number): Reader<number> =>
  (value, where) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max
      ? (value as number)
      : fail(where, 'nombre non valide');

const readDuration: Reader<Duration> = (value, where) => {
  const { value: amount, unit } = readObject(value, where);
  if (unit !== 'day' && unit !== 'month') fail(where, 'durée non valide');
  return { value: readInteger(1, 999)(amount, where), unit };
};

/** N'ajoute la clé que si elle est présente, pour rendre des données identiques. */
function optional<K extends string, T>(source: Record<string, unknown>, key: K, read: Reader<T>, where: string) {
  const value = source[key];
  return (value === undefined || value === null ? {} : { [key]: read(value, `${where}, ${key}`) }) as {
    [P in K]?: T;
  };
}

function readList<T extends { id: string }>(value: unknown, label: string, read: Reader<T>): T[] {
  if (!Array.isArray(value)) fail(label, 'liste manquante');
  const list = (value as unknown[]).map((entry, index) => read(entry, `${label} n° ${index + 1}`));
  if (new Set(list.map((entry) => entry.id)).size !== list.length) fail(label, 'identifiants en double');
  return list;
}

const readProduct: Reader<Product> = (value, where) => {
  const source = readObject(value, where);
  return {
    id: readText(source.id, where),
    ...optional(source, 'barcode', readText, where),
    name: readText(source.name, where),
    ...optional(source, 'brand', readText, where),
    ...optional(source, 'afterOpening', readDuration, where),
    ...optional(source, 'defaultLocationId', readText, where),
  };
};

const readItem: Reader<Item> = (value, where) => {
  const source = readObject(value, where);
  return {
    id: readText(source.id, where),
    productId: readText(source.productId, where),
    locationId: readText(source.locationId, where),
    purchasedOn: readDate(source.purchasedOn, where),
    ...optional(source, 'expiresOn', readDate, where),
    ...optional(source, 'openedOn', readDate, where),
    ...optional(source, 'afterOpening', readDuration, where),
  };
};

const readLocation: Reader<Location> = (value, where) => {
  const source = readObject(value, where);
  return {
    id: readText(source.id, where),
    name: readText(source.name, where),
    reminderLeadDays: readInteger(0, 365)(source.reminderLeadDays, where),
    order: readInteger(0, 1_000_000)(source.order, where),
  };
};

const readSettings: Reader<Settings> = (value, where) => {
  const source = readObject(value, where);
  return {
    id: 'settings',
    reminderHour: readInteger(0, 23)(source.reminderHour, where),
    ...optional(source, 'lastExportAt', readTimestamp, where),
    ...optional(source, 'lastSyncHash', readText, where),
  };
};

export function parseBackup(text: string): Backup {
  let source: Record<string, unknown>;
  try {
    source = readObject(JSON.parse(text), 'Fichier');
  } catch {
    throw new BackupError('Ce fichier n’est pas une sauvegarde lisible.');
  }
  if (source.app !== 'stockapp') throw new BackupError('Ce fichier ne vient pas de Stockapp.');
  const schema = readInteger(1, 1_000_000)(source.schema, 'Version');
  if (schema > SCHEMA_VERSION) {
    throw new BackupError('Cette sauvegarde vient d’une version plus récente. Mets l’app à jour d’abord.');
  }

  const backup: Backup = {
    app: 'stockapp',
    schema,
    exportedAt: readTimestamp(source.exportedAt, 'Date d’export'),
    products: readList(source.products, 'Produits', readProduct),
    items: readList(source.items, 'Exemplaires', readItem),
    locations: readList(source.locations, 'Emplacements', readLocation),
    settings: readSettings(source.settings, 'Réglages'),
  };

  if (backup.locations.length === 0) fail('Emplacements', 'liste vide');
  const barcodes = backup.products.flatMap((product) => product.barcode ?? []);
  if (new Set(barcodes).size !== barcodes.length) fail('Produits', 'codes-barres en double');
  const products = new Set(backup.products.map((product) => product.id));
  const locations = new Set(backup.locations.map((location) => location.id));
  backup.items.forEach((item, index) => {
    if (!products.has(item.productId)) fail(`Exemplaires n° ${index + 1}`, 'produit introuvable');
    if (!locations.has(item.locationId)) fail(`Exemplaires n° ${index + 1}`, 'emplacement introuvable');
  });
  return backup;
}

/** Remplace tout en une seule transaction : en cas d'erreur, rien n'est modifié. */
export async function restoreBackup(db: StockDatabase, backup: Backup): Promise<void> {
  await db.transaction('rw', db.products, db.items, db.locations, db.settings, async () => {
    const current = await db.settings.get('settings');
    const settings: Settings = { ...backup.settings, lastExportAt: backup.exportedAt };
    // L'empreinte décrit ce que contient Rappels sur ce téléphone, pas ce que dit le fichier.
    delete settings.lastSyncHash;
    if (current?.lastSyncHash) settings.lastSyncHash = current.lastSyncHash;

    await Promise.all([db.products.clear(), db.items.clear(), db.locations.clear(), db.settings.clear()]);
    await db.products.bulkAdd(backup.products);
    await db.locations.bulkAdd(backup.locations);
    await db.items.bulkAdd(backup.items);
    await db.settings.add(settings);
  });
}
