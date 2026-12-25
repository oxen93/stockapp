import { describe, expect, it } from 'vitest';
import type { Item, Location, Product, Settings } from '../domain/types';
import { markSynced } from './actions';
import {
  backupToFile,
  BackupError,
  createBackup,
  needsBackup,
  parseBackup,
  restoreBackup,
  type Backup,
} from './backup';
import { SCHEMA_VERSION, type StockDatabase } from './database';
import { openTestDatabase } from './testing';

const NOW = new Date('2026-12-25T10:00:00.000Z');

// « Required » : un champ ajouté au modèle sans l'être à la sauvegarde ne compilera pas ici.
const location: Required<Location> = { id: 'fridge', name: 'Frigo', reminderLeadDays: 1, order: 0 };
const product: Required<Product> = {
  id: 'ham',
  barcode: '3017620422003',
  name: 'Jambon « œuf »',
  brand: 'Marque',
  afterOpening: { value: 4, unit: 'day' },
  defaultLocationId: 'fridge',
};
const item: Required<Item> = {
  id: 'one',
  productId: 'ham',
  locationId: 'fridge',
  purchasedOn: '2026-12-20',
  expiresOn: '2027-01-10',
  openedOn: '2026-12-25',
  afterOpening: { value: 1, unit: 'month' },
};
const minimal: Item = { id: 'two', productId: 'ham', locationId: 'fridge', purchasedOn: '2026-12-20' };
const settings: Required<Settings> = {
  id: 'settings',
  reminderHour: 9,
  lastExportAt: '2026-11-01T10:00:00.000Z',
  lastSyncHash: 'abc',
};

async function fill(db: StockDatabase) {
  await db.locations.clear();
  await db.settings.clear();
  await db.locations.add(location);
  await db.products.add(product);
  await db.items.bulkAdd([item, minimal]);
  await db.settings.add(settings);
}

const content = async (db: StockDatabase) => ({
  products: await db.products.toArray(),
  items: await db.items.toArray(),
  locations: await db.locations.toArray(),
  settings: await db.settings.toArray(),
});

describe('export puis import', () => {
  it('rend des données identiques dans une app vide', async () => {
    const source = openTestDatabase('source');
    await fill(source);
    const file = backupToFile(await createBackup(source, NOW));
    expect(file.name).toBe('stockapp-export-2026-12-25.json');

    const target = openTestDatabase('cible');
    await restoreBackup(target, parseBackup(await file.text()));
    const before = await content(source);
    const after = await content(target);
    expect(after.products).toEqual(before.products);
    expect(after.items).toEqual(before.items);
    expect(after.locations).toEqual(before.locations);
    expect(after.settings).toEqual([{ id: 'settings', reminderHour: 9, lastExportAt: NOW.toISOString() }]);
  });

  it('garde l’empreinte des rappels déjà envoyés par ce téléphone', async () => {
    const db = openTestDatabase();
    await fill(db);
    const backup = await createBackup(db, NOW);
    await db.settings.update('settings', { lastSyncHash: 'plus-recent' });
    await restoreBackup(db, parseBackup(JSON.stringify(backup)));
    expect((await db.settings.get('settings'))!.lastSyncHash).toBe('plus-recent');
  });
});

describe('après une synchronisation sans aucune alerte', () => {
  it('produit un fichier que l’import accepte', async () => {
    const db = openTestDatabase();
    await markSynced(db, '');
    const backup = await createBackup(db, NOW);
    expect(parseBackup(await backupToFile(backup).text()).settings).toEqual({ id: 'settings', reminderHour: 18 });
  });
});

describe('needsBackup', () => {
  it('rappelle la sauvegarde sans export, ou après 30 jours, si le stock n’est pas vide', () => {
    expect(needsBackup(undefined, 0, NOW)).toBe(false);
    expect(needsBackup(undefined, 1, NOW)).toBe(true);
    expect(needsBackup('2026-11-26T10:00:00.000Z', 1, NOW)).toBe(false);
    expect(needsBackup('2026-11-24T10:00:00.000Z', 1, NOW)).toBe(true);
  });
});

describe('fichier non valide', () => {
  const valid = (): Backup => ({
    app: 'stockapp',
    schema: SCHEMA_VERSION,
    exportedAt: NOW.toISOString(),
    products: [product],
    items: [item],
    locations: [location],
    settings,
  });

  it('accepte le modèle de départ', () => {
    expect(parseBackup(JSON.stringify(valid()))).toEqual(valid());
  });

  it.each<[string, unknown]>([
    ['un autre JSON', { hello: 1 }],
    ['une liste', []],
    ['une version plus récente', { ...valid(), schema: SCHEMA_VERSION + 1 }],
    ['une table absente', { ...valid(), items: undefined }],
    ['une date impossible', { ...valid(), items: [{ ...item, expiresOn: '2027-02-30' }] }],
    ['une durée fausse', { ...valid(), items: [{ ...item, afterOpening: { value: 0, unit: 'day' } }] }],
    ['un nom vide', { ...valid(), products: [{ ...product, name: ' ' }] }],
    ['un produit introuvable', { ...valid(), items: [{ ...item, productId: 'x' }] }],
    ['un emplacement introuvable', { ...valid(), items: [{ ...item, locationId: 'x' }] }],
    ['des identifiants en double', { ...valid(), items: [item, item] }],
    ['des codes-barres en double', { ...valid(), products: [product, { ...product, id: 'b' }] }],
    ['aucun emplacement', { ...valid(), items: [], locations: [] }],
    ['une heure impossible', { ...valid(), settings: { ...settings, reminderHour: 24 } }],
  ])('refuse %s', (_, value) => {
    expect(() => parseBackup(JSON.stringify(value))).toThrow(BackupError);
  });

  it('refuse un texte quelconque ou tronqué', () => {
    expect(() => parseBackup('bonjour')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify(valid()).slice(0, -20))).toThrow(BackupError);
  });

  it('ne modifie rien si l’écriture échoue en cours de route', async () => {
    const db = openTestDatabase();
    await fill(db);
    const before = await content(db);
    const broken = { ...valid(), items: [item, item] };
    await expect(restoreBackup(db, broken)).rejects.toThrow();
    expect(await content(db)).toEqual(before);
  });
});
