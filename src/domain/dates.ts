import type { Duration, LocalDate, LocalDateTime } from './types';

// Les calculs se font en UTC : aucun changement d'heure ne peut décaler un jour.
// Au format « YYYY-MM-DD », comparer deux dates revient à comparer deux textes.

const pad = (n: number) => String(n).padStart(2, '0');
const format = (date: Date): LocalDate => date.toISOString().slice(0, 10);

/** Jour affiché par le téléphone à cet instant. */
export function toLocalDate(now: Date): LocalDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function toLocalDateTime(now: Date): LocalDateTime {
  return `${toLocalDate(now)} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** Dernier jour du mois (de 1 à 12), pour les dates imprimées en MM/AAAA. */
export function lastDayOfMonth(year: number, month: number): LocalDate {
  return format(new Date(Date.UTC(year, month, 0)));
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return format(result);
}

/** Si le jour n'existe pas dans le mois d'arrivée, prend le dernier jour de ce mois. */
export function addMonths(date: LocalDate, months: number): LocalDate {
  const start = new Date(date);
  const target = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const last = lastDayOfMonth(target.getUTCFullYear(), target.getUTCMonth() + 1);
  const sameDay = `${last.slice(0, 8)}${pad(start.getUTCDate())}`;
  return sameDay < last ? sameDay : last;
}

export function addDuration(date: LocalDate, { value, unit }: Duration): LocalDate {
  return unit === 'month' ? addMonths(date, value) : addDays(date, value);
}
