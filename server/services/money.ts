/**
 * Decimal-safe monetary arithmetic powered by BigInt fixed-point integers.
 * Eliminates IEEE-754 floating-point drift across invoices, taxes, discounts,
 * double-entry journals, and financial reports.
 */

const CENTS_SCALE = 100n;
const RATE_SCALE = 10000n; // 4 decimal places for quantities & tax rates

function parseScaledBigInt(input: string | number | bigint, decimals: number): bigint {
  if (typeof input === 'bigint') {
    return input * 10n ** BigInt(decimals);
  }
  const raw = typeof input === 'number' ? input.toFixed(decimals + 2) : String(input).trim();
  if (!raw) return 0n;

  const cleaned = raw.replace(/[$,\s]/g, '');
  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    throw new Error(`Invalid decimal monetary value: "${raw}"`);
  }

  const sign = match[1] === '-' ? -1n : 1n;
  const intPart = match[2];
  const fracPart = match[3] || '';

  const padded = fracPart.padEnd(decimals + 1, '0');
  const kept = padded.slice(0, decimals);
  const roundingDigit = Number(padded[decimals] || '0');

  let value = BigInt(intPart + kept);
  if (roundingDigit >= 5) {
    value += 1n;
  }
  return sign * value;
}

/** Round half-away-from-zero when dividing numerator by positive denominator */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) {
    throw new Error('Denominator must be positive');
  }
  const negative = numerator < 0n;
  const absNum = negative ? -numerator : numerator;
  const quotient = absNum / denominator;
  const remainder = absNum % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}

/** Parse a dollar/currency string or number into exact integer cents. */
export function parseMoneyToCents(input: string | number): number {
  const scaled = parseScaledBigInt(input, 2);
  const num = Number(scaled);
  if (!Number.isSafeInteger(num)) {
    throw new Error('Monetary amount exceeds safe precision range');
  }
  return num;
}

/** Format integer cents into canonical fixed 2-decimal string (e.g. 123450 -> "1234.50"). */
export function centsToDecimalString(cents: number): string {
  const safe = Math.round(cents);
  const negative = safe < 0;
  const abs = BigInt(Math.abs(safe));
  const whole = abs / CENTS_SCALE;
  const frac = (abs % CENTS_SCALE).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

/** Multiply a quantity decimal string (up to 4 decimals) by unit rate in cents. */
export function multiplyQuantityByRateCents(quantity: string | number, rateCents: number): number {
  const qtyScaled = parseScaledBigInt(quantity, 4);
  const product = qtyScaled * BigInt(Math.round(rateCents));
  const rounded = divRoundHalfUp(product, RATE_SCALE);
  return Number(rounded);
}

/** Calculate percentage of integer cents using exact BigInt arithmetic (e.g. 8.25%). */
export function percentOfCents(amountCents: number, percent: string | number): number {
  const pctScaled = parseScaledBigInt(percent, 4); // e.g. 8.25 -> 82500n
  const numerator = BigInt(Math.round(amountCents)) * pctScaled;
  // Percent divides by 100, and pctScaled is scaled by 10000 => denominator 1000000n
  const rounded = divRoundHalfUp(numerator, 1000000n);
  return Number(rounded);
}

/** Sum integer cents cleanly with BigInt accumulator. */
export function sumCents(values: number[]): number {
  let total = 0n;
  for (const val of values) {
    total += BigInt(Math.round(val));
  }
  return Number(total);
}

/** Calculate normalized document totals for invoices (supports percent or fixed discount + tax). */
export function calculateInvoiceTotals(params: {
  items: Array<{ quantity: string | number; rateCents: number }>;
  discountType: 'percent' | 'fixed';
  discountValue: string | number;
  taxRatePercent: string | number;
  paidCents?: number;
}): {
  lineAmountsCents: number[];
  subtotalCents: number;
  discountCents: number;
  taxableCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  balanceDueCents: number;
} {
  const lineAmountsCents = params.items.map((item) => {
    const qtyScaled = parseScaledBigInt(item.quantity, 4);
    if (qtyScaled < 0n) throw new Error('Line item quantity cannot be negative');
    if (item.rateCents < 0) throw new Error('Line item rate cannot be negative');
    return multiplyQuantityByRateCents(item.quantity, item.rateCents);
  });

  const subtotalCents = sumCents(lineAmountsCents);

  let discountCents = 0;
  if (params.discountType === 'percent') {
    const pct = Number(String(params.discountValue || '0').trim());
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      throw new Error('Discount percentage must be between 0 and 100');
    }
    discountCents = percentOfCents(subtotalCents, params.discountValue || '0');
  } else {
    discountCents = parseMoneyToCents(params.discountValue || '0');
    if (discountCents < 0) throw new Error('Discount amount cannot be negative');
  }
  if (discountCents > subtotalCents) {
    discountCents = subtotalCents;
  }

  const taxableCents = subtotalCents - discountCents;

  const taxPct = Number(String(params.taxRatePercent || '0').trim());
  if (!Number.isFinite(taxPct) || taxPct < 0 || taxPct > 100) {
    throw new Error('Tax rate must be between 0 and 100');
  }
  const taxCents = percentOfCents(taxableCents, params.taxRatePercent || '0');
  const totalCents = taxableCents + taxCents;
  const paidCents = Math.max(0, Math.round(params.paidCents || 0));
  const balanceDueCents = Math.max(0, totalCents - paidCents);

  return {
    lineAmountsCents,
    subtotalCents,
    discountCents,
    taxableCents,
    taxCents,
    totalCents,
    paidCents,
    balanceDueCents,
  };
}

/** Format cents as currency string (e.g. "$1,234.50"). */
export function formatCurrency(cents: number, symbol = '$'): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  const withCommas = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${symbol}${withCommas}.${rem}`;
}
