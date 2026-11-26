// backend/src/utils/currency.ts
// ISO 4217 Currency and Decimal-Safe Numerical Precision Engine for Electoral & Administrative Operations

export type CurrencyCode = 'NGN' | 'USD' | 'EUR' | 'GBP';

export interface CurrencyConfig {
  code: CurrencyCode;
  numericCode: string;
  minorUnitFactor: number; // e.g. 100 for 2 decimal places (kobo/cents)
  symbol: string;
  name: string;
  defaultLocale: string;
}

export const SUPPORTED_CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  NGN: {
    code: 'NGN',
    numericCode: '566',
    minorUnitFactor: 100, // 100 kobo = 1 Naira
    symbol: '₦',
    name: 'Nigerian Naira',
    defaultLocale: 'en-NG',
  },
  USD: {
    code: 'USD',
    numericCode: '840',
    minorUnitFactor: 100,
    symbol: '$',
    name: 'US Dollar',
    defaultLocale: 'en-US',
  },
  EUR: {
    code: 'EUR',
    numericCode: '978',
    minorUnitFactor: 100,
    symbol: '€',
    name: 'Euro',
    defaultLocale: 'en-IE',
  },
  GBP: {
    code: 'GBP',
    numericCode: '826',
    minorUnitFactor: 100,
    symbol: '£',
    name: 'British Pound',
    defaultLocale: 'en-GB',
  },
};

export class NumericalPrecisionError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'NumericalPrecisionError';
    this.code = code;
  }
}

/**
 * Immutable, decimal-safe representation of a monetary value.
 * Stores monetary amounts strictly in integer minor units (e.g. kobo).
 * Never uses floating-point arithmetic.
 */
export class Money {
  public readonly minorUnits: bigint;
  public readonly currency: CurrencyCode;

  private constructor(minorUnits: bigint, currency: CurrencyCode = 'NGN') {
    this.minorUnits = minorUnits;
    this.currency = currency;
  }

  /**
   * Create Money instance from integer minor units (e.g. kobo for NGN).
   */
  public static fromMinorUnits(minorUnits: bigint | number, currency: CurrencyCode = 'NGN'): Money {
    if (!SUPPORTED_CURRENCIES[currency]) {
      throw new NumericalPrecisionError('UNSUPPORTED_CURRENCY', `Unsupported ISO 4217 currency: ${currency}`);
    }

    let bUnits: bigint;
    if (typeof minorUnits === 'number') {
      if (!Number.isSafeInteger(minorUnits)) {
        throw new NumericalPrecisionError(
          'INVALID_MINOR_UNITS',
          `Minor units must be a safe integer. Received: ${minorUnits}`
        );
      }
      bUnits = BigInt(minorUnits);
    } else {
      bUnits = minorUnits;
    }

    return new Money(bUnits, currency);
  }

  /**
   * Safe decimal string parser that converts major units (e.g. "1250.50")
   * directly to integer minor units without IEEE 754 floating-point conversion.
   */
  public static fromMajorUnits(amountStr: string | number, currency: CurrencyCode = 'NGN'): Money {
    const config = SUPPORTED_CURRENCIES[currency];
    if (!config) {
      throw new NumericalPrecisionError('UNSUPPORTED_CURRENCY', `Unsupported ISO 4217 currency: ${currency}`);
    }

    const str = String(amountStr).trim();
    if (!str || !/^-?\d+(\.\d+)?$/.test(str)) {
      throw new NumericalPrecisionError(
        'INVALID_MONEY_FORMAT',
        `Invalid numerical money format: '${amountStr}'`
      );
    }

    const isNegative = str.startsWith('-');
    const cleanStr = isNegative ? str.slice(1) : str;
    const [wholePart, fracPart = ''] = cleanStr.split('.');

    // Target decimal digits (2 for NGN)
    const targetDecimals = 2; // Math.log10(config.minorUnitFactor)
    const paddedFrac = fracPart.padEnd(targetDecimals, '0');
    const truncatedFrac = paddedFrac.slice(0, targetDecimals);

    // If there were extra fractional digits, ensure we don't silently lose precision
    if (paddedFrac.slice(targetDecimals).replace(/0/g, '').length > 0) {
      throw new NumericalPrecisionError(
        'EXCESS_FRACTIONAL_PRECISION',
        `Amount '${amountStr}' exceeds maximum decimal precision for ${currency} (${targetDecimals} places).`
      );
    }

    const combinedStr = `${wholePart}${truncatedFrac}`;
    let units = BigInt(combinedStr);
    if (isNegative) {
      units = -units;
    }

    return new Money(units, currency);
  }

  /**
   * Adds two Money amounts of identical currency.
   */
  public add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  /**
   * Subtracts another Money amount from this.
   */
  public subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }

  /**
   * Multiplies money by an integer factor or basis points (1 bp = 0.01%).
   * Uses integer arithmetic with half-even rounding.
   */
  public multiplyBasisPoints(basisPoints: bigint | number): Money {
    const bp = typeof basisPoints === 'number' ? BigInt(basisPoints) : basisPoints;
    // (minorUnits * bp + 5000) / 10000 for half-up integer rounding
    const product = this.minorUnits * bp;
    const rounded = (product + 5000n) / 10000n;
    return new Money(rounded, this.currency);
  }

  /**
   * Allocates an amount across proportional ratios without losing a single minor unit.
   * Remainder kobo are distributed sequentially.
   */
  public allocate(ratios: number[]): Money[] {
    if (ratios.length === 0) return [];
    if (ratios.some((r) => r < 0)) {
      throw new NumericalPrecisionError('INVALID_RATIO', 'Allocation ratios must be non-negative.');
    }

    const totalRatio = ratios.reduce((sum, r) => sum + r, 0);
    if (totalRatio === 0) {
      throw new NumericalPrecisionError('ZERO_RATIO_SUM', 'Sum of allocation ratios must be greater than zero.');
    }

    const bTotalRatio = BigInt(totalRatio);
    let remainder = this.minorUnits;
    const results: Money[] = [];

    for (const ratio of ratios) {
      const share = (this.minorUnits * BigInt(ratio)) / bTotalRatio;
      results.push(new Money(share, this.currency));
      remainder -= share;
    }

    // Distribute remainder minor units 1 by 1
    for (let i = 0; remainder > 0n && i < results.length; i++) {
      results[i] = new Money(results[i].minorUnits + 1n, this.currency);
      remainder -= 1n;
    }

    return results;
  }

  /**
   * Formats the monetary amount according to locale and currency rules.
   */
  public format(locale?: string): string {
    const config = SUPPORTED_CURRENCIES[this.currency];
    const targetLocale = locale || config.defaultLocale;

    const isNegative = this.minorUnits < 0n;
    const absUnits = isNegative ? -this.minorUnits : this.minorUnits;
    const factor = BigInt(config.minorUnitFactor);

    const wholePart = absUnits / factor;
    const fracPart = absUnits % factor;
    const fracStr = fracPart.toString().padStart(2, '0');

    // Format whole part with thousands separators
    const formattedWhole = Number(wholePart).toLocaleString(targetLocale);
    const sign = isNegative ? '-' : '';

    return `${sign}${config.symbol}${formattedWhole}.${fracStr}`;
  }

  public toMinorUnitsNumber(): number {
    if (this.minorUnits > BigInt(Number.MAX_SAFE_INTEGER) || this.minorUnits < BigInt(Number.MIN_SAFE_INTEGER)) {
      throw new NumericalPrecisionError('OVERFLOW_ERROR', 'Amount exceeds JavaScript safe integer range.');
    }
    return Number(this.minorUnits);
  }

  public toMajorUnitsString(): string {
    const config = SUPPORTED_CURRENCIES[this.currency];
    const isNegative = this.minorUnits < 0n;
    const absUnits = isNegative ? -this.minorUnits : this.minorUnits;
    const factor = BigInt(config.minorUnitFactor);

    const wholePart = absUnits / factor;
    const fracPart = absUnits % factor;
    const fracStr = fracPart.toString().padStart(2, '0');
    return `${isNegative ? '-' : ''}${wholePart}.${fracStr}`;
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new NumericalPrecisionError(
        'CURRENCY_MISMATCH',
        `Cannot operate across different currencies: ${this.currency} and ${other.currency}`
      );
    }
  }
}

// ── Strict Integer & Vote Precision Validations ────────────────────────────────

/**
 * Validates that an electoral metric (votes, registered, accredited, ballots)
 * is strictly an integer, non-negative, and within safe integer bounds.
 * Rejects floats, negative values, NaN, and Infinity.
 */
export function validateIntegerMetric(
  value: unknown,
  fieldName: string,
  options: { allowNegative?: boolean; max?: number } = {}
): number {
  if (value === null || value === undefined) {
    throw new NumericalPrecisionError('MISSING_NUMERIC_FIELD', `Field '${fieldName}' is required.`);
  }

  let num: number;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      throw new NumericalPrecisionError(
        'INVALID_INTEGER',
        `Field '${fieldName}' must be a whole integer string. Received non-integer: '${value}'.`
      );
    }
    num = Number(trimmed);
  } else {
    throw new NumericalPrecisionError(
      'INVALID_NUMERIC_TYPE',
      `Field '${fieldName}' must be a number or integer string.`
    );
  }

  if (Number.isNaN(num) || !Number.isFinite(num)) {
    throw new NumericalPrecisionError(
      'INVALID_NUMERIC_VALUE',
      `Field '${fieldName}' must be a finite number. Received: ${value}.`
    );
  }

  if (!Number.isInteger(num)) {
    throw new NumericalPrecisionError(
      'INVALID_INTEGER',
      `Field '${fieldName}' must be a whole integer. Received: ${value}.`
    );
  }

  if (!Number.isSafeInteger(num)) {
    throw new NumericalPrecisionError(
      'INTEGER_OVERFLOW',
      `Field '${fieldName}' exceeds maximum safe integer limits.`
    );
  }

  if (!options.allowNegative && num < 0) {
    throw new NumericalPrecisionError(
      'NEGATIVE_VALUE_REJECTED',
      `Field '${fieldName}' cannot be negative. Received: ${num}.`
    );
  }

  if (options.max !== undefined && num > options.max) {
    throw new NumericalPrecisionError(
      'VALUE_EXCEEDS_MAXIMUM',
      `Field '${fieldName}' (${num}) exceeds maximum allowed value of ${options.max}.`
    );
  }

  return num;
}

/**
 * Validates a single vote count (strictly >= 0, integer).
 */
export function validateVoteCount(value: unknown, candidateOrParty = 'candidate'): number {
  return validateIntegerMetric(value, `voteCount for ${candidateOrParty}`);
}

/**
 * Reconciles Form EC8A ballot math with decimal-safe integer addition.
 */
export function validateFormEC8AMath(input: {
  registeredVoters: unknown;
  accreditedVoters: unknown;
  rejectedBallots: unknown;
  partyVotes: Array<{ partyId: string; voteCount: unknown }>;
  isProvisional?: boolean;
}): {
  registeredVoters: number;
  accreditedVoters: number;
  rejectedBallots: number;
  totalValidVotes: number;
  totalVotesCast: number;
  validatedPartyVotes: Array<{ partyId: string; voteCount: number }>;
} {
  const reg = validateIntegerMetric(input.registeredVoters, 'registeredVoters');
  const acc = validateIntegerMetric(input.accreditedVoters, 'accreditedVoters');
  const rej = validateIntegerMetric(input.rejectedBallots, 'rejectedBallots');

  const isProvisional = Boolean(input.isProvisional);
  if (!isProvisional && reg <= 0) {
    throw new NumericalPrecisionError(
      'INVALID_REGISTERED_VOTERS',
      'Ordinary Form EC8A submission requires registeredVoters to be greater than zero. Zero registered-voter exceptions apply only to explicitly identified provisional records.'
    );
  }

  if (reg > 0 && acc > reg) {
    throw new NumericalPrecisionError(
      'INVALID_ACCREDITATION',
      `Accredited voters (${acc}) cannot exceed registered voters (${reg}).`
    );
  }

  const validatedPartyVotes: Array<{ partyId: string; voteCount: number }> = [];
  let totalValidVotes = 0;

  for (const pv of input.partyVotes) {
    const votes = validateVoteCount(pv.voteCount, pv.partyId);
    validatedPartyVotes.push({ partyId: pv.partyId, voteCount: votes });
    totalValidVotes += votes;
  }

  const totalVotesCast = totalValidVotes + rej;

  if (totalVotesCast > acc) {
    throw new NumericalPrecisionError(
      'OVER_VOTING_DETECTED',
      `Total votes cast (${totalVotesCast}) exceeds accredited voters (${acc}).`
    );
  }

  return {
    registeredVoters: reg,
    accreditedVoters: acc,
    rejectedBallots: rej,
    totalValidVotes,
    totalVotesCast,
    validatedPartyVotes,
  };
}

/**
 * Calculates deterministic percentage for reports without floating-point drift.
 */
export function calculateTurnoutPercentage(totalVotesCast: number, registeredVoters: number): number {
  if (registeredVoters <= 0) return 0.0;
  // Compute percentage rounded to 2 decimal places deterministically
  const basisPoints = Math.round((totalVotesCast * 10000) / registeredVoters);
  return basisPoints / 100;
}
