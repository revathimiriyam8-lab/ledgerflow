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
