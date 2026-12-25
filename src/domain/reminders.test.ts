import { describe, expect, it } from 'vitest';
import { buildReminders, buildShortcutUrl, syncHash } from './reminders';
import { buildEntries } from './stock';
import type { Item, Location, Product } from './types';

const fridge: Location = { id: 'fridge', name: 'Frigo', reminderLeadDays: 1, order: 0 };
const bathroom: Location = { id: 'bath', name: 'Salle de bain', reminderLeadDays: 14, order: 1 };
const ham: Product = { id: 'ham', name: 'Jambon', afterOpening: { value: 2, unit: 'day' } };
const cream: Product = { id: 'cream', name: 'Crème' };
const morning = new Date(2026, 11, 25, 9, 0);

let nextId = 0;
const item = (productId: string, rest: Partial<Item> = {}): Item => ({
  id: String(nextId++),
  productId,
  locationId: 'fridge',
  purchasedOn: '2026-12-25',
  ...rest,
});
const build = (items: Item[], products = [ham, cream], today = '2026-12-25') =>
  buildEntries(items, products, [fridge, bathroom], today);

describe('buildReminders', () => {
  it('regroupe les exemplaires identiques et trie par moment d’alerte', () => {
    const entries = build([
      item('ham', { expiresOn: '2026-12-31' }),
      item('ham', { expiresOn: '2026-12-31' }),
      item('ham', { expiresOn: '2026-12-31', openedOn: '2026-12-26' }),
      item('cream', { expiresOn: '2028-06-30', locationId: 'bath' }),
      item('cream'),
    ]);
    expect(buildReminders(entries, 18, morning)).toEqual([
      { title: "Jambon : à consommer jusqu'au 28/12", due: '2026-12-27 18:00' },
      { title: "Jambon × 2 : à consommer jusqu'au 31/12", due: '2026-12-30 18:00' },
      { title: "Crème : à consommer jusqu'au 30/06", due: '2028-06-16 18:00' },
    ]);
  });

  it('précise l’année si elle change entre l’alerte et la date', () => {
    const entries = build([item('cream', { expiresOn: '2027-01-01' })]);
    expect(buildReminders(entries, 18, morning)[0]!.title).toBe("Crème : à consommer jusqu'au 01/01/2027");
  });

  it('ignore les périmés', () => {
    expect(buildReminders(build([item('ham', { expiresOn: '2026-12-24' })]), 18, morning)).toEqual([]);
  });
});

describe('syncHash', () => {
  const items = [
    item('ham', { expiresOn: '2026-12-31' }),
    item('ham', { expiresOn: '2026-12-31' }),
    item('cream', { expiresOn: '2027-01-02', locationId: 'bath' }),
  ];
  const initial = syncHash(build(items), 18);

  it('ne change ni avec le temps qui passe, ni avec l’ordre', () => {
    expect(syncHash(build(items, undefined, '2027-02-01'), 18)).toBe(initial);
    expect(syncHash(build([...items].reverse()), 18)).toBe(initial);
  });

  it('change quand on ouvre, retire, déplace, renomme ou change l’heure', () => {
    const [first, ...others] = items;
    const changes = [
      syncHash(build([{ ...first!, openedOn: '2026-12-25' }, ...others]), 18),
      syncHash(build(others), 18),
      syncHash(build([{ ...first!, locationId: 'bath' }, ...others]), 18),
      syncHash(build(items, [{ ...ham, name: 'Jambon fumé' }, cream]), 18),
      syncHash(build(items), 9),
    ];
    expect(new Set([initial, ...changes]).size).toBe(changes.length + 1);
  });

  it('est vide sans exemplaire daté', () => {
    expect(syncHash(build([item('cream')]), 18)).toBe('');
  });
});

describe('buildShortcutUrl', () => {
  it('transmet le JSON sans perte, caractères spéciaux compris', () => {
    const items = [{ title: "Jambon & œufs × 2 : jusqu'au 28/12 #1", due: '2026-12-27 18:00' }];
    const url = buildShortcutUrl(items);
    expect(url.startsWith('shortcuts://run-shortcut?name=Sync%20peremption&input=text&text=')).toBe(true);
    const text = url.slice(url.indexOf('&text=') + '&text='.length);
    expect(text).not.toMatch(/[&#+ ]/);
    expect(JSON.parse(decodeURIComponent(text))).toEqual({ v: 1, items });
  });
});
