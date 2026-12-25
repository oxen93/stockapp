import { describe, expect, it } from 'vitest';
import {
  addDays,
  addDuration,
  addMonths,
  daysBetween,
  isLocalDate,
  lastDayOfMonth,
  toLocalDate,
  toLocalDateTime,
} from './dates';

describe('addDays', () => {
  it.each([
    ['2026-12-25', 4, '2026-12-29'],
    ['2026-12-29', 4, '2027-01-02'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2027-01-03', -7, '2026-12-27'],
    // Passages à l'heure d'été et à l'heure d'hiver.
    ['2027-03-27', 2, '2027-03-29'],
    ['2027-10-30', 2, '2027-11-01'],
  ])('%s + %i jours = %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});

describe('addMonths', () => {
  it.each([
    ['2027-01-15', 1, '2027-02-15'],
    ['2027-01-31', 1, '2027-02-28'],
    ['2028-01-31', 1, '2028-02-29'],
    ['2027-03-31', 1, '2027-04-30'],
    ['2026-12-31', 2, '2027-02-28'],
    ['2026-06-30', 12, '2027-06-30'],
    ['2028-02-29', 12, '2029-02-28'],
  ])('%s + %i mois = %s', (date, months, expected) => {
    expect(addMonths(date, months)).toBe(expected);
  });
});

describe('addDuration', () => {
  it('distingue les jours et les mois', () => {
    expect(addDuration('2027-01-31', { value: 1, unit: 'day' })).toBe('2027-02-01');
    expect(addDuration('2027-01-31', { value: 1, unit: 'month' })).toBe('2027-02-28');
  });
});

describe('daysBetween', () => {
  it('compte les jours, changements d’heure compris', () => {
    expect(daysBetween('2026-12-25', '2026-12-28')).toBe(3);
    expect(daysBetween('2026-12-25', '2026-12-20')).toBe(-5);
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
  });
});

describe('isLocalDate', () => {
  it('n’accepte que des jours réels au bon format', () => {
    expect(isLocalDate('2028-02-29')).toBe(true);
    for (const value of ['2027-02-29', '2027-13-01', '2027-1-1', '28/12/2026', '', null, 20261228]) {
      expect(isLocalDate(value)).toBe(false);
    }
  });
});

describe('lastDayOfMonth', () => {
  it('convertit une date imprimée en MM/AAAA', () => {
    expect(lastDayOfMonth(2027, 6)).toBe('2027-06-30');
    expect(lastDayOfMonth(2027, 12)).toBe('2027-12-31');
    expect(lastDayOfMonth(2028, 2)).toBe('2028-02-29');
  });
});

describe('heure du téléphone', () => {
  it('garde le jour local, même près de minuit', () => {
    expect(toLocalDate(new Date(2026, 11, 28, 0, 5))).toBe('2026-12-28');
    expect(toLocalDate(new Date(2026, 11, 28, 23, 55))).toBe('2026-12-28');
  });

  it('écrit la date et l’heure sur deux chiffres', () => {
    expect(toLocalDateTime(new Date(2027, 0, 5, 8, 3))).toBe('2027-01-05 08:03');
  });
});
