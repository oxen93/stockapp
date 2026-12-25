import { daysBetween } from './dates';
import type { Duration, LocalDate } from './types';

const DAY_MONTH = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** « 28 déc. », avec l'année si ce n'est pas l'année en cours. */
export function formatDate(date: LocalDate, today: LocalDate): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return (sameYear ? DAY_MONTH : DAY_MONTH_YEAR).format(new Date(date));
}

/** « Demain », « Dans 3 jours », « Périmé depuis 2 jours »... */
export function formatDelay(date: LocalDate, today: LocalDate): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'Aujourd’hui';
  if (days === 1) return 'Demain';
  if (days < 0) return `Périmé depuis ${plural(-days, 'jour')}`;
  if (days < 60) return `Dans ${days} jours`;
  return `Dans ${Math.floor(days / 30)} mois`;
}

export function formatDuration({ value, unit }: Duration): string {
  return unit === 'month' ? `${value} mois` : plural(value, 'jour');
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}
