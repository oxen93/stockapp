import type { Duration, Item, LocalDate, Location, Product } from '../domain/types';
import type { StockDatabase } from './database';

export interface NewStock {
  barcode?: string;
  name: string;
  brand?: string;
  afterOpening?: Duration;
  locationId: string;
  quantity: number;
  expiresOn?: LocalDate;
  purchasedOn: LocalDate;
}

const sameName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'accent' }) === 0;

/** Crée ou met à jour la fiche produit, puis ajoute un exemplaire par unité. */
export async function addStock(db: StockDatabase, input: NewStock): Promise<void> {
  const { barcode, brand, afterOpening, locationId, quantity, expiresOn, purchasedOn } = input;
  const name = input.name.trim();

  await db.transaction('rw', db.products, db.items, async () => {
    const known = barcode
      ? await db.products.where('barcode').equals(barcode).first()
      : await db.products.filter((product) => !product.barcode && sameName(product.name, name)).first();

    const product: Product = {
      id: known?.id ?? crypto.randomUUID(),
      barcode,
      name,
      brand: brand ?? known?.brand,
      // Sans code-barres, le formulaire n'est pas prérempli : un champ vide n'efface rien.
      afterOpening: barcode ? afterOpening : (afterOpening ?? known?.afterOpening),
      defaultLocationId: locationId,
    };
    await db.products.put(product);

    const items: Item[] = Array.from({ length: quantity }, () => ({
      id: crypto.randomUUID(),
      productId: product.id,
      locationId,
      purchasedOn,
      expiresOn,
    }));
    await db.items.bulkAdd(items);
  });
}

/** `afterOpening` n'est fourni que si la fiche produit n'a pas de durée. */
export async function openItem(
  db: StockDatabase,
  id: string,
  openedOn: LocalDate,
  afterOpening?: Duration,
): Promise<void> {
  await db.items.update(id, afterOpening ? { openedOn, afterOpening } : { openedOn });
}

/** Ne change que l'emplacement et la date affichée au moment du déplacement. */
export async function moveItem(
  db: StockDatabase,
  id: string,
  locationId: string,
  expiresOn: LocalDate | undefined,
): Promise<void> {
  await db.items.update(id, { locationId, expiresOn });
}

export async function finishItem(db: StockDatabase, id: string): Promise<void> {
  await db.items.delete(id);
}

/** Annule « Terminé ». */
export async function restoreItem(db: StockDatabase, item: Item): Promise<void> {
  await db.transaction('rw', db.items, db.locations, async () => {
    // L'emplacement a pu être supprimé entre-temps, puisqu'il était peut-être vide.
    const location = (await db.locations.get(item.locationId)) ?? (await db.locations.orderBy('order').first());
    if (location) await db.items.put({ ...item, locationId: location.id });
  });
}

/** Le nom appartient à la fiche produit, le reste à l'exemplaire seul. */
export async function updateItem(
  db: StockDatabase,
  item: Item,
  name: string,
  changes: Pick<Item, 'expiresOn' | 'openedOn' | 'afterOpening' | 'purchasedOn'>,
): Promise<void> {
  await db.transaction('rw', db.items, db.products, async () => {
    await db.products.update(item.productId, { name: name.trim() });
    await db.items.update(item.id, changes);
  });
}

export async function addLocation(db: StockDatabase, name: string): Promise<void> {
  await db.transaction('rw', db.locations, async () => {
    const last = await db.locations.orderBy('order').last();
    await db.locations.add({
      id: crypto.randomUUID(),
      name: name.trim(),
      reminderLeadDays: 7,
      order: (last?.order ?? -1) + 1,
    });
  });
}

export async function updateLocation(
  db: StockDatabase,
  id: string,
  changes: Partial<Pick<Location, 'name' | 'reminderLeadDays'>>,
): Promise<void> {
  await db.locations.update(id, changes);
}

/** Refuse de supprimer un emplacement qui contient des exemplaires, ou le dernier. */
export async function deleteLocation(db: StockDatabase, id: string): Promise<boolean> {
  return db.transaction('rw', db.locations, db.items, db.products, async () => {
    if ((await db.items.where('locationId').equals(id).count()) > 0) return false;
    if ((await db.locations.count()) <= 1) return false;
    await db.locations.delete(id);
    await db.products
      .filter((product) => product.defaultLocationId === id)
      .modify((product) => {
        delete product.defaultLocationId;
      });
    return true;
  });
}

/** Retient ce qui vient d'être envoyé à Rappels. Une empreinte vide n'est pas enregistrée. */
export async function markSynced(db: StockDatabase, hash: string): Promise<void> {
  await db.settings.update('settings', { lastSyncHash: hash || undefined });
}
