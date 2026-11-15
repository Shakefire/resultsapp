// backend/tests/currency.test.ts
// Unit tests for ISO 4217 Currency, Integer Minor Unit Arithmetic & Numerical Precision

import { describe, it, expect } from 'vitest';
import {
  Money,
  NumericalPrecisionError,
  validateIntegerMetric,
  validateVoteCount,
  validateFormEC8AMath,
  calculateTurnoutPercentage,
} from '../src/utils/currency';

describe('Phase 8 Currency & Numerical Precision Engine', () => {
  it('correctly creates Money from integer minor units (kobo) for NGN', () => {
    const fee = Money.fromMinorUnits(500000n, 'NGN'); // 5,000 NGN = 500,000 kobo
    expect(fee.minorUnits).toBe(500000n);
    expect(fee.currency).toBe('NGN');
    expect(fee.toMinorUnitsNumber()).toBe(500000);
    expect(fee.toMajorUnitsString()).toBe('5000.00');
    expect(fee.format('en-NG')).toBe('₦5,000.00');
  });

  it('safely parses major units strings to minor units without floating-point drift', () => {
    // 0.1 + 0.2 in standard JS float is 0.30000000000000004
    const m1 = Money.fromMajorUnits('0.10', 'NGN');
    const m2 = Money.fromMajorUnits('0.20', 'NGN');
    const sum = m1.add(m2);

    expect(sum.minorUnits).toBe(30n); // Exactly 30 kobo
    expect(sum.toMajorUnitsString()).toBe('0.30');
    expect(sum.format('en-NG')).toBe('₦0.30');
  });

  it('rejects excess fractional precision beyond minor unit scale', () => {
    expect(() => Money.fromMajorUnits('100.555', 'NGN')).toThrow(NumericalPrecisionError);
    expect(() => Money.fromMajorUnits('invalid-amount', 'NGN')).toThrow(NumericalPrecisionError);
  });

  it('performs exact addition and subtraction with currency check', () => {
    const deposit = Money.fromMajorUnits('2500000.00', 'NGN'); // 2.5M Naira
    const processingFee = Money.fromMajorUnits('5000.50', 'NGN');
    const net = deposit.subtract(processingFee);

    expect(net.minorUnits).toBe(249499950n); // 2,494,999.50
    expect(net.format('en-NG')).toBe('₦2,494,999.50');

    const foreign = Money.fromMinorUnits(1000n, 'USD');
    expect(() => deposit.add(foreign)).toThrow(NumericalPrecisionError);
  });

  it('allocates minor units cleanly without losing rounding remainder', () => {
    // Allocate 100 kobo equally across 3 recipients (33.333...)
    const total = Money.fromMinorUnits(100n, 'NGN');
    const shares = total.allocate([1, 1, 1]);

    expect(shares.length).toBe(3);
    expect(shares[0].minorUnits).toBe(34n); // Remainder distributed to first recipient
    expect(shares[1].minorUnits).toBe(33n);
    expect(shares[2].minorUnits).toBe(33n);

    // Sum of shares must equal original total exactly
    const allocatedSum = shares[0].minorUnits + shares[1].minorUnits + shares[2].minorUnits;
    expect(allocatedSum).toBe(100n);
  });

  it('validates integer electoral metrics and strictly rejects non-integers and negative values', () => {
    expect(validateIntegerMetric(500, 'registeredVoters')).toBe(500);
    expect(validateIntegerMetric('250', 'accreditedVoters')).toBe(250);

    // Floats must be rejected
    expect(() => validateIntegerMetric(12.5, 'voteCount')).toThrow('must be a whole integer');
    expect(() => validateIntegerMetric('12.5', 'voteCount')).toThrow('must be a whole integer');

    // Negatives must be rejected
    expect(() => validateIntegerMetric(-5, 'rejectedBallots')).toThrow('cannot be negative');

    // NaN / non-numeric
    expect(() => validateIntegerMetric(NaN, 'voteCount')).toThrow('must be a finite number');
    expect(() => validateIntegerMetric('abc', 'voteCount')).toThrow('must be a whole integer');
  });

  it('reconciles Form EC8A ballot arithmetic deterministically', () => {
    const validResult = validateFormEC8AMath({
      registeredVoters: 1000,
      accreditedVoters: 600,
      rejectedBallots: 10,
      partyVotes: [
        { partyId: 'party-apc', voteCount: 350 },
        { partyId: 'party-pdp', voteCount: 240 },
      ],
    });

    expect(validResult.totalValidVotes).toBe(590);
    expect(validResult.totalVotesCast).toBe(600);

    // Over-voting: total votes cast > accredited voters
    expect(() =>
      validateFormEC8AMath({
        registeredVoters: 1000,
        accreditedVoters: 500,
        rejectedBallots: 5,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 300 },
          { partyId: 'party-pdp', voteCount: 200 }, // 300 + 200 + 5 = 505 > 500
        ],
      })
    ).toThrow('Total votes cast (505) exceeds accredited voters (500)');

    // Accreditation > Registered
    expect(() =>
      validateFormEC8AMath({
        registeredVoters: 500,
        accreditedVoters: 600,
        rejectedBallots: 0,
        partyVotes: [],
      })
    ).toThrow('Accredited voters (600) cannot exceed registered voters (500)');
  });

  it('calculates turnout percentage deterministically without floating-point artifacts', () => {
    // 1 / 3 = 0.3333333333333333... -> 33.33%
    const turnout = calculateTurnoutPercentage(1, 3);
    expect(turnout).toBe(33.33);

    // 0 / 0 edge case
    expect(calculateTurnoutPercentage(0, 0)).toBe(0.0);
  });
});
