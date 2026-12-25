export const BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const;

/** Clé de contrôle commune à EAN-8, UPC-A et EAN-13. */
function hasValidCheckDigit(code: string): boolean {
  const digits = [...code].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0);
  return check === (10 - (sum % 10)) % 10;
}

/** UPC-E (8 chiffres) est une forme compressée d'UPC-A (12 chiffres). */
function expandUpcE(code: string): string {
  const system = code.slice(0, 1);
  const body = code.slice(1, 7);
  const check = code.slice(7);
  const last = body.slice(5);

  if ('012'.includes(last)) {
    return `${system}${body.slice(0, 2)}${last}0000${body.slice(2, 5)}${check}`;
  }
  if (last === '3') return `${system}${body.slice(0, 3)}00000${body.slice(3, 5)}${check}`;
  if (last === '4') return `${system}${body.slice(0, 4)}00000${body.slice(4, 5)}${check}`;
  return `${system}${body.slice(0, 5)}0000${last}${check}`;
}

/**
 * Renvoie un EAN-8 ou un EAN-13 (UPC-A et UPC-E sont convertis en EAN-13),
 * ou `null` si le code n'est pas valide.
 */
export function normalizeBarcode(rawValue: string, format?: string): string | null {
  let code = rawValue.replace(/\s/g, '');
  if (!/^\d+$/.test(code)) return null;
  if (format === 'upc_e' && code.length === 8) code = expandUpcE(code);
  if (code.length === 12) code = `0${code}`;
  if (code.length !== 8 && code.length !== 13) return null;
  return hasValidCheckDigit(code) ? code : null;
}
