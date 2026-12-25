import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupBarcode, parsePeriodAfterOpening } from './openFoodFacts';

afterEach(() => vi.unstubAllGlobals());

function stubFetch(status: number, body: unknown) {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }));
}

describe('parsePeriodAfterOpening', () => {
  it.each([
    ['12 M', { value: 12, unit: 'month' }],
    ['12M', { value: 12, unit: 'month' }],
    ['12 mois', { value: 12, unit: 'month' }],
    ['6 months', { value: 6, unit: 'month' }],
    ['10 jours', { value: 10, unit: 'day' }],
    ['2 ans', { value: 24, unit: 'month' }],
  ])('lit « %s »', (input, expected) => {
    expect(parsePeriodAfterOpening(input)).toEqual(expected);
  });

  it.each(['', 'M', '0 mois', 'environ un an', '12'])('ignore « %s »', (input) => {
    expect(parsePeriodAfterOpening(input)).toBeUndefined();
  });
});

describe('lookupBarcode', () => {
  it('préfère le nom français et lit la durée après ouverture', async () => {
    stubFetch(200, {
      product: {
        product_name: 'Deodorant',
        product_name_fr: 'Déodorant',
        brands: 'Marque',
        periods_after_opening: '12 mois',
      },
    });
    expect(await lookupBarcode('8718951087415')).toEqual({
      status: 'found',
      product: { name: 'Déodorant', brand: 'Marque', afterOpening: { value: 12, unit: 'month' } },
    });
  });

  it('signale un produit inconnu', async () => {
    stubFetch(404, { status: 'failure' });
    expect(await lookupBarcode('3600523417827')).toEqual({ status: 'unknown' });
  });

  it('distingue panne serveur, coupure réseau et délai dépassé', async () => {
    stubFetch(503, {});
    expect(await lookupBarcode('1')).toEqual({ status: 'error', reason: 'server' });

    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Load failed');
    });
    expect(await lookupBarcode('1')).toEqual({ status: 'error', reason: 'network' });

    vi.stubGlobal('fetch', async () => {
      throw new DOMException('timeout', 'TimeoutError');
    });
    expect(await lookupBarcode('1')).toEqual({ status: 'error', reason: 'timeout' });
  });
});
