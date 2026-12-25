import { describe, expect, it } from 'vitest';
import { effectiveDate, getStatus, isExpired, reminderAt } from './expiry';
import type { Duration } from './types';

const days = (value: number): Duration => ({ value, unit: 'day' });
const months = (value: number): Duration => ({ value, unit: 'month' });

const FRIDGE = 1;
const FREEZER = 7;
const BATHROOM = 14;

describe('effectiveDate', () => {
  it('prend la fin de vie après ouverture si elle arrive avant la péremption', () => {
    const item = { expiresOn: '2027-01-10', openedOn: '2026-12-25' };
    expect(effectiveDate(item, { afterOpening: days(4) })).toBe('2026-12-29');
  });

  it('prend la péremption si elle arrive avant', () => {
    const item = { expiresOn: '2026-12-27', openedOn: '2026-12-25' };
    expect(effectiveDate(item, { afterOpening: days(4) })).toBe('2026-12-27');
  });

  it('se contente de l’ouverture sans date de péremption', () => {
    expect(effectiveDate({ openedOn: '2027-01-31' }, { afterOpening: months(1) })).toBe('2027-02-28');
  });

  it('n’a pas de date sans péremption ni ouverture', () => {
    expect(effectiveDate({}, { afterOpening: days(4) })).toBeUndefined();
  });

  it('n’a pas de date si la durée après ouverture est inconnue', () => {
    expect(effectiveDate({ openedOn: '2026-12-25' }, {})).toBeUndefined();
  });

  it('garde la péremption d’un exemplaire fermé, ou ouvert sans durée connue', () => {
    expect(effectiveDate({ expiresOn: '2027-01-10' }, { afterOpening: days(4) })).toBe('2027-01-10');
    expect(effectiveDate({ expiresOn: '2027-01-10', openedOn: '2026-12-25' }, {})).toBe('2027-01-10');
  });

  it('préfère la durée de l’exemplaire à celle du produit', () => {
    const item = { openedOn: '2026-12-25', afterOpening: days(2) };
    expect(effectiveDate(item, { afterOpening: days(4) })).toBe('2026-12-27');
  });
});

describe('isExpired', () => {
  it('ne périme que le lendemain de la date réelle', () => {
    expect(isExpired('2026-12-28', '2026-12-28')).toBe(false);
    expect(isExpired('2026-12-28', '2026-12-29')).toBe(true);
  });
});

describe('getStatus', () => {
  it.each([
    ['2026-12-26', 'normal'],
    ['2026-12-27', 'urgent'],
    ['2026-12-28', 'urgent'],
    ['2026-12-29', 'expired'],
  ])('au frigo pour le 2026-12-28, le %s : %s', (today, expected) => {
    expect(getStatus('2026-12-28', FRIDGE, today)).toBe(expected);
  });

  it('signale un exemplaire sans date', () => {
    expect(getStatus(undefined, FRIDGE, '2026-12-28')).toBe('undated');
  });
});

describe('reminderAt', () => {
  const morning = new Date(2026, 11, 25, 9, 0);

  it('place l’alerte avant la date réelle, selon l’emplacement', () => {
    expect(reminderAt('2026-12-28', FRIDGE, 18, morning)).toBe('2026-12-27 18:00');
    expect(reminderAt('2027-06-30', FREEZER, 18, morning)).toBe('2027-06-23 18:00');
  });

  it('écrit l’heure sur deux chiffres', () => {
    expect(reminderAt('2026-12-28', FRIDGE, 8, morning)).toBe('2026-12-27 08:00');
  });

  it('reporte une alerte passée au jour même si l’heure n’est pas atteinte', () => {
    expect(reminderAt('2027-01-02', BATHROOM, 18, morning)).toBe('2026-12-25 18:00');
  });

  it('reporte au lendemain si l’heure est atteinte ou dépassée', () => {
    expect(reminderAt('2027-01-02', BATHROOM, 18, new Date(2026, 11, 25, 18, 0))).toBe('2026-12-26 18:00');
    expect(reminderAt('2027-01-02', BATHROOM, 18, new Date(2026, 11, 25, 21, 0))).toBe('2026-12-26 18:00');
  });

  it('peut alerter le jour même de la date réelle, mais pas après', () => {
    expect(reminderAt('2026-12-28', FRIDGE, 18, new Date(2026, 11, 28, 9, 0))).toBe('2026-12-28 18:00');
    expect(reminderAt('2026-12-28', FRIDGE, 18, new Date(2026, 11, 28, 19, 0))).toBeUndefined();
  });

  it('n’alerte pas pour un exemplaire périmé', () => {
    expect(reminderAt('2026-12-28', FRIDGE, 18, new Date(2026, 11, 29, 9, 0))).toBeUndefined();
  });

  it('accepte un délai de 0 jour', () => {
    expect(reminderAt('2026-12-28', 0, 18, morning)).toBe('2026-12-28 18:00');
  });
});
