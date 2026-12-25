import { describe, expect, it } from 'vitest';
import { normalizeBarcode } from './barcode';

describe('normalizeBarcode', () => {
  it('garde un EAN-13 et un EAN-8 valides', () => {
    expect(normalizeBarcode('3017620422003', 'ean_13')).toBe('3017620422003');
    expect(normalizeBarcode('80466468', 'ean_8')).toBe('80466468');
  });

  it('convertit UPC-A en EAN-13', () => {
    expect(normalizeBarcode('042100005264', 'upc_a')).toBe('0042100005264');
  });

  it('convertit UPC-E en EAN-13', () => {
    expect(normalizeBarcode('04252614', 'upc_e')).toBe('0042100005264');
  });

  it('accepte les espaces d’une saisie manuelle', () => {
    expect(normalizeBarcode(' 3 017620 422003 ')).toBe('3017620422003');
  });

  it('refuse une clé fausse, une longueur inconnue ou des lettres', () => {
    expect(normalizeBarcode('3017620422004')).toBeNull();
    expect(normalizeBarcode('12345')).toBeNull();
    expect(normalizeBarcode('30176204220AB')).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
  });
});
