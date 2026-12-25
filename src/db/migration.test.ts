import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, StockDatabase } from './database';
import { openTestDatabase, track } from './testing';

/**
 * Copies figées des schémas déployés et de données réelles de chaque version. Ne jamais les
 * modifier : à chaque nouvelle version, en ajouter une. Le test ouvre chacune avec l'app actuelle.
 */
const HISTORY = [
  {
    version: 1,
    stores: {
      products: 'id, &barcode',
      items: 'id, productId, locationId',
      locations: 'id, order',
      settings: 'id',
    },
    data: {
      products: [
        { id: 'ham', barcode: '3017620422003', name: 'Jambon', afterOpening: { value: 4, unit: 'day' } },
        { id: 'soup', name: 'Soupe maison' },
      ],
      items: [
        { id: 'a', productId: 'ham', locationId: 'fridge', purchasedOn: '2026-12-20', expiresOn: '2027-01-10' },
        { id: 'b', productId: 'soup', locationId: 'fridge', purchasedOn: '2026-12-21', openedOn: '2026-12-22' },
      ],
      locations: [{ id: 'fridge', name: 'Mon frigo', reminderLeadDays: 2, order: 0 }],
      settings: [{ id: 'settings', reminderHour: 9, lastSyncHash: 'abc' }],
    },
  },
];

async function createOldDatabase(name: string, { version, stores, data }: (typeof HISTORY)[number]) {
  const old = track(new Dexie(name));
  old.version(version).stores(stores);
  for (const [table, rows] of Object.entries(data)) await old.table(table).bulkAdd(rows);
  old.close();
}

async function readAll(db: Dexie) {
  const tables = ['products', 'items', 'locations', 'settings'];
  return Object.fromEntries(await Promise.all(tables.map(async (name) => [name, await db.table(name).toArray()])));
}

describe('migrations', () => {
  it('couvre toutes les versions, jusqu’à la version actuelle', async () => {
    const db = openTestDatabase();
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(HISTORY.map(({ version }) => version)).toEqual(Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1));
  });

  it.each(HISTORY)('ouvre une base en version $version sans rien perdre', async (old) => {
    await createOldDatabase('test', old);
    expect(await readAll(openTestDatabase())).toEqual(old.data);
  });

  it('conserve les données lors d’un prochain changement de schéma', async () => {
    const [first] = HISTORY;
    await createOldDatabase('test', first!);

    class NextDatabase extends StockDatabase {
      constructor(name: string) {
        super(name);
        this.version(SCHEMA_VERSION + 1)
          .stores({ items: 'id, productId, locationId, expiresOn' })
          .upgrade((transaction) =>
            transaction.table('items').toCollection().modify((item: { note?: string }) => {
              item.note = 'migré';
            }),
          );
      }
    }
    const next = track(new NextDatabase('test'));
    expect(await readAll(next)).toEqual({
      ...first!.data,
      items: first!.data.items.map((item) => ({ ...item, note: 'migré' })),
    });
    expect(await next.items.where('expiresOn').equals('2027-01-10').count()).toBe(1);
  });
});
