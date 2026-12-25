import { describe, expect, it } from 'vitest';
import { formatDate, formatDelay, formatDuration } from './format';

const TODAY = '2026-12-25';

describe('formatDate', () => {
  it('n’affiche l’année que si elle change', () => {
    expect(formatDate('2026-12-28', TODAY)).toBe('28 déc.');
    expect(formatDate('2027-01-10', TODAY)).toBe('10 janv. 2027');
  });
});

describe('formatDelay', () => {
  it.each([
    ['2026-12-25', 'Aujourd’hui'],
    ['2026-12-26', 'Demain'],
    ['2026-12-28', 'Dans 3 jours'],
    ['2026-12-24', 'Périmé depuis 1 jour'],
    ['2026-12-20', 'Périmé depuis 5 jours'],
    ['2027-06-30', 'Dans 6 mois'],
  ])('%s : %s', (date, expected) => {
    expect(formatDelay(date, TODAY)).toBe(expected);
  });
});

describe('formatDuration', () => {
  it('accorde les jours', () => {
    expect(formatDuration({ value: 1, unit: 'day' })).toBe('1 jour');
    expect(formatDuration({ value: 4, unit: 'day' })).toBe('4 jours');
    expect(formatDuration({ value: 12, unit: 'month' })).toBe('12 mois');
  });
});
