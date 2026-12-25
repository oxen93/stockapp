import { describe, expect, it } from 'vitest';
import { effectiveDate } from '../domain/expiry';
import {
  addLocation,
  addStock,
  deleteLocation,
  finishItem,
  moveItem,
  openItem,
  restoreItem,
  updateItem,
  type NewStock,
} from './actions';
import type { StockDatabase } from './database';
import { openTestDatabase } from './testing';

const ham: NewStock = {
  barcode: '3017620422003',
  name: 'Jambon',
  afterOpening: { value: 4, unit: 'day' },
  locationId: '',
  quantity: 3,
  expiresOn: '2027-01-10',
  purchasedOn: '2026-12-25',
};

async function setup(): Promise<{ db: StockDatabase; fridge: string; freezer: string }> {
  const db = openTestDatabase();
  const [fridge, freezer] = await db.locations.orderBy('order').toArray();
  return { db, fridge: fridge!.id, freezer: freezer!.id };
}

describe('addStock', () => {
  it('ajoute 3 jambons en une fois ; en ouvrir 1 en laisse 2 fermés avec les bonnes dates', async () => {
    const { db, fridge } = await setup();
    await addStock(db, { ...ham, locationId: fridge });
    const [first] = await db.items.toArray();
    await openItem(db, first!.id, '2026-12-25');

    const [product] = await db.products.toArray();
    const items = await db.items.toArray();
    const dates = items.map((item) => [Boolean(item.openedOn), effectiveDate(item, product!)]).sort();
    expect(dates).toEqual([
      [false, '2027-01-10'],
      [false, '2027-01-10'],
      [true, '2026-12-29'],
    ]);
  });

  it('réutilise et met à jour la fiche d’un produit déjà scanné', async () => {
    const { db, fridge, freezer } = await setup();
    await addStock(db, { ...ham, brand: 'Marque', locationId: fridge });
    await addStock(db, { ...ham, name: ' Jambon blanc ', afterOpening: undefined, locationId: freezer, quantity: 1 });
    expect(await db.items.count()).toBe(4);
    const products = await db.products.toArray();
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({ name: 'Jambon blanc', brand: 'Marque', defaultLocationId: freezer });
    expect(products[0]!.afterOpening).toBeUndefined();
  });

  it('retrouve un ajout manuel par son nom, sans confondre les accents', async () => {
    const { db, fridge } = await setup();
    const manual = { ...ham, barcode: undefined, locationId: fridge, quantity: 1 };
    await addStock(db, { ...manual, name: 'Pâte' });
    await addStock(db, { ...manual, name: 'pâte', afterOpening: undefined });
    await addStock(db, { ...manual, name: 'Pâté' });
    const products = await db.products.toArray();
    expect(products.map((product) => product.name).sort()).toEqual(['pâte', 'Pâté'].sort());
    expect(products.find((product) => product.name === 'pâte')!.afterOpening).toEqual(ham.afterOpening);
  });
});

describe('exemplaires', () => {
  it('n’applique une durée saisie à l’ouverture qu’à l’exemplaire', async () => {
    const { db, fridge } = await setup();
    await addStock(db, { ...ham, afterOpening: undefined, locationId: fridge });
    const [first] = await db.items.toArray();
    await openItem(db, first!.id, '2026-12-25', { value: 2, unit: 'day' });
    expect((await db.items.get(first!.id))!.afterOpening).toEqual({ value: 2, unit: 'day' });
    expect((await db.products.toArray())[0]!.afterOpening).toBeUndefined();
  });

  it('déplace sans toucher aux autres champs', async () => {
    const { db, fridge, freezer } = await setup();
    await addStock(db, { ...ham, locationId: fridge, quantity: 1 });
    const [before] = await db.items.toArray();
    await openItem(db, before!.id, '2026-12-25');
    await moveItem(db, before!.id, freezer, '2027-03-31');
    expect(await db.items.get(before!.id)).toEqual({
      ...before,
      openedOn: '2026-12-25',
      locationId: freezer,
      expiresOn: '2027-03-31',
    });
  });

  it('supprime un exemplaire terminé, garde la fiche, et sait annuler', async () => {
    const { db, fridge } = await setup();
    await addStock(db, { ...ham, locationId: fridge, quantity: 1 });
    const [item] = await db.items.toArray();
    await finishItem(db, item!.id);
    expect(await db.items.count()).toBe(0);
    expect(await db.products.count()).toBe(1);
    await restoreItem(db, item!);
    expect(await db.items.toArray()).toEqual([item]);
  });

  it('range un exemplaire annulé ailleurs si son emplacement a disparu', async () => {
    const { db, fridge, freezer } = await setup();
    await addStock(db, { ...ham, locationId: fridge, quantity: 1 });
    const [item] = await db.items.toArray();
    await finishItem(db, item!.id);
    await deleteLocation(db, fridge);
    await restoreItem(db, item!);
    expect((await db.items.toArray())[0]!.locationId).toBe(freezer);
  });

  it('modifie le nom sur la fiche et les dates sur l’exemplaire, un champ vidé étant effacé', async () => {
    const { db, fridge } = await setup();
    await addStock(db, { ...ham, locationId: fridge, quantity: 2 });
    const [first, second] = await db.items.toArray();
    await openItem(db, first!.id, '2026-12-25');
    await updateItem(db, first!, 'Jambon fumé', { purchasedOn: '2026-12-24', openedOn: undefined });
    expect((await db.products.toArray())[0]!.name).toBe('Jambon fumé');
    const updated = await db.items.get(first!.id);
    expect(updated).toMatchObject({ purchasedOn: '2026-12-24' });
    expect(updated!.openedOn).toBeUndefined();
    expect(await db.items.get(second!.id)).toEqual(second);
  });
});

describe('emplacements', () => {
  it('ajoute un emplacement à la fin', async () => {
    const { db } = await setup();
    await addLocation(db, ' Cave ');
    expect((await db.locations.orderBy('order').last())!.name).toBe('Cave');
  });

  it('refuse de supprimer un emplacement occupé, ou le dernier', async () => {
    const { db, fridge } = await setup();
    await addStock(db, { ...ham, locationId: fridge, quantity: 1 });
    expect(await deleteLocation(db, fridge)).toBe(false);

    const [item] = await db.items.toArray();
    await finishItem(db, item!.id);
    expect(await deleteLocation(db, fridge)).toBe(true);
    expect((await db.products.toArray())[0]!.defaultLocationId).toBeUndefined();

    for (const location of (await db.locations.toArray()).slice(1)) await deleteLocation(db, location.id);
    const [last] = await db.locations.toArray();
    expect(await deleteLocation(db, last!.id)).toBe(false);
  });
});
