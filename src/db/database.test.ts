import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { databaseName, StockDatabase } from './database';

const opened: StockDatabase[] = [];

function open(name = 'test'): StockDatabase {
  const database = new StockDatabase(name);
  opened.push(database);
  return database;
}

afterEach(async () => {
  opened.splice(0).forEach((database) => database.close());
  await Promise.all((await Dexie.getDatabaseNames()).map((name) => Dexie.delete(name)));
});

describe('databaseName', () => {
  it('réserve la base réelle à la production', () => {
    expect(databaseName('production')).toBe('stockapp');
    expect(databaseName('preview')).toBe('stockapp-dev');
    expect(databaseName(undefined)).toBe('stockapp-dev');
  });
});

describe('premier lancement', () => {
  it('crée les quatre emplacements dans l’ordre, et les réglages', async () => {
    const database = open();
    const locations = await database.locations.orderBy('order').toArray();
    expect(locations.map(({ name, reminderLeadDays }) => [name, reminderLeadDays])).toEqual([
      ['Frigo', 1],
      ['Congélo', 7],
      ['Placard', 7],
      ['Salle de bain', 14],
    ]);
    expect(new Set(locations.map(({ id }) => id)).size).toBe(4);
    expect(await database.settings.get('settings')).toEqual({ id: 'settings', reminderHour: 18 });
  });

  it('ne recrée rien aux lancements suivants', async () => {
    const first = open();
    const [fridge] = await first.locations.orderBy('order').toArray();
    await first.locations.delete(fridge!.id);
    await first.settings.update('settings', { reminderHour: 9 });
    first.close();

    const second = open();
    expect(await second.locations.count()).toBe(3);
    expect((await second.settings.get('settings'))?.reminderHour).toBe(9);
  });
});

describe('contenu', () => {
  it('refuse deux fiches avec le même code-barres, mais accepte plusieurs ajouts manuels', async () => {
    const { products } = open();
    await products.add({ id: 'a', name: 'Jambon', barcode: '3017620422003' });
    await expect(products.add({ id: 'b', name: 'Autre', barcode: '3017620422003' })).rejects.toThrow();
    await products.bulkAdd([
      { id: 'c', name: 'Tomates' },
      { id: 'd', name: 'Soupe maison' },
    ]);
    expect(await products.count()).toBe(3);
  });

  it('sépare les essais de l’inventaire réel', async () => {
    const real = open(databaseName('production'));
    const trial = open(databaseName('preview'));
    await trial.products.add({ id: 'a', name: 'Essai' });
    expect(await trial.products.count()).toBe(1);
    expect(await real.products.count()).toBe(0);
  });
});
