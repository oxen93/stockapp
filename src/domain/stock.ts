import { effectiveDate, getStatus, type Status } from './expiry';
import type { Item, LocalDate, Location, Product } from './types';

/** Un exemplaire avec tout ce qu'il faut pour l'afficher. */
export interface StockEntry {
  item: Item;
  product: Product;
  location: Location;
  /** Date réelle, absente si rien ne permet de la calculer. */
  date?: LocalDate;
  status: Status;
}

export interface StockGroup {
  product: Product;
  entries: StockEntry[];
  openCount: number;
}

export function buildEntries(
  items: Item[],
  products: Product[],
  locations: Location[],
  today: LocalDate,
): StockEntry[] {
  const productById = new Map(products.map((product) => [product.id, product]));
  const locationById = new Map(locations.map((location) => [location.id, location]));
  return items.flatMap((item) => {
    const product = productById.get(item.productId);
    const location = locationById.get(item.locationId);
    if (!product || !location) return [];
    const date = effectiveDate(item, product);
    return [{ item, product, location, date, status: getStatus(date, location.reminderLeadDays, today) }];
  });
}

/** Les dates vides passent en dernier. */
function compareDates(a: LocalDate | undefined, b: LocalDate | undefined): number {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? -1 : 1;
}

/** Par date réelle, les ouverts d'abord à date égale. */
export function compareEntries(a: StockEntry, b: StockEntry): number {
  return (
    compareDates(a.date, b.date) ||
    Number(!a.item.openedOn) - Number(!b.item.openedOn) ||
    a.product.name.localeCompare(b.product.name, 'fr') ||
    a.item.id.localeCompare(b.item.id)
  );
}

export function datedEntries(entries: StockEntry[]): StockEntry[] {
  return entries.filter((entry) => entry.date).sort(compareEntries);
}

export function groupByProduct(entries: StockEntry[]): StockGroup[] {
  const groups = new Map<string, StockGroup>();
  for (const entry of [...entries].sort(compareEntries)) {
    const group = groups.get(entry.product.id) ?? { product: entry.product, entries: [], openCount: 0 };
    group.entries.push(entry);
    if (entry.item.openedOn) group.openCount++;
    groups.set(entry.product.id, group);
  }
  return [...groups.values()];
}

/**
 * Exemplaires fermés que l'on peut ouvrir, le plus proche de sa péremption d'abord. Un seul
 * par date : deux paquets fermés de même date sont interchangeables.
 */
export function choicesToOpen(entries: StockEntry[], productId: string, locationId: string): StockEntry[] {
  const closed = entries
    .filter(({ item }) => item.productId === productId && item.locationId === locationId && !item.openedOn)
    .sort((a, b) => compareDates(a.item.expiresOn, b.item.expiresOn) || compareEntries(a, b));
  return closed.filter((entry, index) => entry.item.expiresOn !== closed[index - 1]?.item.expiresOn || index === 0);
}
