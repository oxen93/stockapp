import { describe, expect, it } from 'vitest';
import { buildEntries, choicesToOpen, datedEntries, groupByProduct } from './stock';
import type { Item, Location, Product } from './types';

const TODAY = '2026-12-25';
const fridge: Location = { id: 'fridge', name: 'Frigo', reminderLeadDays: 1, order: 0 };
const bathroom: Location = { id: 'bath', name: 'Salle de bain', reminderLeadDays: 14, order: 1 };
const ham: Product = { id: 'ham', name: 'Jambon', afterOpening: { value: 4, unit: 'day' } };
const cream: Product = { id: 'cream', name: 'Crème' };

const item = (id: string, productId: string, rest: Partial<Item> = {}): Item => ({
  id,
  productId,
  locationId: 'fridge',
  purchasedOn: TODAY,
  ...rest,
});
const build = (items: Item[]) => buildEntries(items, [ham, cream], [fridge, bathroom], TODAY);
const ids = (entries: { item: Item }[]) => entries.map((entry) => entry.item.id);

describe('buildEntries', () => {
  it('calcule la date réelle et le statut selon l’emplacement', () => {
    const [inFridge, inBathroom] = build([
      item('a', 'cream', { expiresOn: '2027-01-02' }),
      item('b', 'cream', { expiresOn: '2027-01-02', locationId: 'bath' }),
    ]);
    expect(inFridge).toMatchObject({ date: '2027-01-02', status: 'normal' });
    expect(inBathroom).toMatchObject({ date: '2027-01-02', status: 'urgent' });
  });
});

describe('datedEntries', () => {
  it('trie par date réelle, les ouverts d’abord, sans les exemplaires non datés', () => {
    const entries = build([
      item('sans-date', 'cream'),
      item('tard', 'cream', { expiresOn: '2027-03-01' }),
      item('ferme', 'cream', { expiresOn: '2026-12-29' }),
      item('ouvert', 'ham', { expiresOn: '2027-01-10', openedOn: TODAY }),
      item('perime', 'ham', { expiresOn: '2026-12-20' }),
    ]);
    expect(ids(datedEntries(entries))).toEqual(['perime', 'ouvert', 'ferme', 'tard']);
  });
});

describe('groupByProduct', () => {
  it('regroupe et compte les ouverts, les produits sans date en dernier', () => {
    const groups = groupByProduct(
      build([
        item('c', 'cream'),
        item('h1', 'ham', { expiresOn: '2027-01-10' }),
        item('h2', 'ham', { expiresOn: '2027-01-10', openedOn: TODAY }),
        item('h3', 'ham', { expiresOn: '2027-01-10' }),
      ]),
    );
    expect(groups.map((group) => [group.product.name, group.entries.length, group.openCount])).toEqual([
      ['Jambon', 3, 1],
      ['Crème', 1, 0],
    ]);
    expect(ids(groups[0]!.entries)[0]).toBe('h2');
  });
});

describe('choicesToOpen', () => {
  it('propose d’abord la date la plus proche, une fois par date, dans le même emplacement', () => {
    const entries = build([
      item('sans-date', 'ham'),
      item('loin', 'ham', { expiresOn: '2027-02-01' }),
      item('proche', 'ham', { expiresOn: '2027-01-10' }),
      item('proche-bis', 'ham', { expiresOn: '2027-01-10' }),
      item('deja-ouvert', 'ham', { expiresOn: '2026-12-26', openedOn: TODAY }),
      item('ailleurs', 'ham', { expiresOn: '2026-12-26', locationId: 'bath' }),
      item('autre-produit', 'cream', { expiresOn: '2026-12-26' }),
    ]);
    expect(ids(choicesToOpen(entries, 'ham', 'fridge'))).toEqual(['proche', 'loin', 'sans-date']);
  });

  it('propose un exemplaire sans date s’il n’y a que lui', () => {
    expect(ids(choicesToOpen(build([item('a', 'ham')]), 'ham', 'fridge'))).toEqual(['a']);
  });
});
