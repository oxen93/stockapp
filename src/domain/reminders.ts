import { addDays } from './dates';
import { reminderAt } from './expiry';
import type { StockEntry } from './stock';
import type { LocalDate, LocalDateTime } from './types';

export interface Reminder {
  title: string;
  due: LocalDateTime;
}

const SHORTCUT_NAME = 'Sync peremption';

/** « 28/12 », avec l'année si elle diffère de celle de l'alerte. */
function shortDate(date: LocalDate, due: LocalDateTime): string {
  const [year, month, day] = date.split('-');
  return due.startsWith(`${year}-`) ? `${day}/${month}` : `${day}/${month}/${year}`;
}

/** Une alerte par produit, moment d'alerte et date réelle. */
export function buildReminders(entries: StockEntry[], hour: number, now: Date): Reminder[] {
  const groups = new Map<string, { name: string; date: LocalDate; due: LocalDateTime; count: number }>();
  for (const { product, location, date } of entries) {
    const due = date && reminderAt(date, location.reminderLeadDays, hour, now);
    if (!due) continue;
    const key = `${product.id} ${due} ${date}`;
    const group = groups.get(key) ?? { name: product.name, date, due, count: 0 };
    group.count++;
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name, 'fr'))
    .map(({ name, date, due, count }) => ({
      title: `${name}${count > 1 ? ` × ${count}` : ''} : à consommer jusqu'au ${shortDate(date, due)}`,
      due,
    }));
}

/** Empreinte courte et stable d'un texte (cyrb53). */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * Empreinte des alertes, à comparer à la dernière envoyée. Elle ne dépend pas de l'heure
 * qu'il est : seule une modification du stock ou des réglages la change. Vide sans alerte.
 */
export function syncHash(entries: StockEntry[], hour: number): string {
  const lines = entries.flatMap(({ product, location, date }) =>
    date ? [JSON.stringify([product.id, product.name, date, addDays(date, -location.reminderLeadDays), hour])] : [],
  );
  return lines.length > 0 ? hash(lines.sort().join('\n')) : '';
}

export function buildShortcutUrl(items: Reminder[]): string {
  const payload = JSON.stringify({ v: 1, items });
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${encodeURIComponent(payload)}`;
}
