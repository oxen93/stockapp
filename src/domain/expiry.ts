import { addDays, addDuration, toLocalDate, toLocalDateTime } from './dates';
import type { Item, LocalDate, LocalDateTime, Product } from './types';

export type Status = 'undated' | 'normal' | 'urgent' | 'expired';

/**
 * Date réelle d'un exemplaire : la plus proche entre la péremption et la fin de vie après
 * ouverture. La règle est la même dans tous les emplacements.
 */
export function effectiveDate(
  item: Pick<Item, 'expiresOn' | 'openedOn' | 'afterOpening'>,
  product: Pick<Product, 'afterOpening'>,
): LocalDate | undefined {
  const duration = item.afterOpening ?? product.afterOpening;
  const openedUntil = item.openedOn && duration ? addDuration(item.openedOn, duration) : undefined;
  if (!item.expiresOn || !openedUntil) return item.expiresOn ?? openedUntil;
  return item.expiresOn < openedUntil ? item.expiresOn : openedUntil;
}

/** Un exemplaire est encore bon le jour même de sa date réelle. */
export function isExpired(date: LocalDate, today: LocalDate): boolean {
  return today > date;
}

export function getStatus(date: LocalDate | undefined, leadDays: number, today: LocalDate): Status {
  if (!date) return 'undated';
  if (isExpired(date, today)) return 'expired';
  return today >= addDays(date, -leadDays) ? 'urgent' : 'normal';
}

/**
 * Moment de l'alerte : `leadDays` jours avant la date réelle, à `hour` heures. S'il est déjà
 * passé, la prochaine occurrence de cette heure, sans dépasser la date réelle.
 */
export function reminderAt(
  date: LocalDate,
  leadDays: number,
  hour: number,
  now: Date,
): LocalDateTime | undefined {
  const at = (day: LocalDate): LocalDateTime => `${day} ${String(hour).padStart(2, '0')}:00`;
  const today = toLocalDate(now);
  const current = toLocalDateTime(now);

  const planned = at(addDays(date, -leadDays));
  if (planned > current) return planned;

  const nextDay = at(today) > current ? today : addDays(today, 1);
  return nextDay <= date ? at(nextDay) : undefined;
}
