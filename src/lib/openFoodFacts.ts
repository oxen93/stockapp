export interface Duration {
  value: number;
  unit: 'day' | 'month';
}

export interface FoundProduct {
  name?: string;
  brand?: string;
  afterOpening?: Duration;
}

export type LookupResult =
  | { status: 'found'; product: FoundProduct }
  | { status: 'unknown' }
  | { status: 'error'; reason: 'timeout' | 'network' | 'server' };

const FIELDS = 'code,product_name,product_name_fr,brands,periods_after_opening';
const TIMEOUT_MS = 5000;

/** Le champ est un texte libre : « 12 M », « 12 mois », « 12 months »... */
export function parsePeriodAfterOpening(text: string): Duration | undefined {
  const match = /^\s*(\d{1,3})\s*(months?|mois|m|jours?|days?|j|d|ans?|years?)\b/i.exec(text);
  const value = Number(match?.[1]);
  const unit = match?.[2]?.toLowerCase();
  if (!value || !unit) return undefined;
  if (unit.startsWith('m')) return { value, unit: 'month' };
  if (unit.startsWith('a') || unit.startsWith('y')) return { value: value * 12, unit: 'month' };
  return { value, unit: 'day' };
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

export async function lookupBarcode(code: string): Promise<LookupResult> {
  const url = `https://world.openfoodfacts.org/api/v3/product/${encodeURIComponent(code)}?product_type=all&fields=${FIELDS}`;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (response.status === 404) return { status: 'unknown' };
    if (!response.ok) return { status: 'error', reason: 'server' };

    const body = (await response.json()) as { product?: Record<string, unknown> } | null;
    if (!body?.product) return { status: 'unknown' };

    const { product } = body;
    const period = text(product.periods_after_opening);
    return {
      status: 'found',
      product: {
        name: text(product.product_name_fr) ?? text(product.product_name),
        brand: text(product.brands),
        afterOpening: period ? parsePeriodAfterOpening(period) : undefined,
      },
    };
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    return { status: 'error', reason: timedOut ? 'timeout' : 'network' };
  }
}
