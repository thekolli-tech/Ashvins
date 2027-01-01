import { ConflictException } from '@nestjs/common';
import {
  assertPartnerEligibleForPlan,
  calculateAnnualSavingsMinor,
  calculateGstBreakdown,
  evaluateTrialWindow,
  isPartnerEligibleForPlan,
} from './partner-pricing';

describe('partner-pricing helpers', () => {
  it('calculates GST separately on pharmacy and clinic base prices (paise)', () => {
    const pharmacyMonthly = calculateGstBreakdown(49900);
    expect(pharmacyMonthly).toEqual({
      baseAmountMinor: 49900,
      gstRatePct: 18,
      gstAmountMinor: 8982,
      totalAmountMinor: 58882,
      currency: 'INR',
      gstIncluded: false,
    });

    const clinicAnnual = calculateGstBreakdown(999900);
    expect(clinicAnnual.gstAmountMinor).toBe(179982);
    expect(clinicAnnual.totalAmountMinor).toBe(1179882);
    expect(clinicAnnual.gstIncluded).toBe(false);
  });

  it('calculates exact annual savings vs paying monthly for 12 months', () => {
    expect(calculateAnnualSavingsMinor(49900, 499900)).toBe(98900); // ₹989
    expect(calculateAnnualSavingsMinor(99900, 999900)).toBe(198900); // ₹1,989
  });

  it('enforces partner-category plan eligibility', () => {
    expect(isPartnerEligibleForPlan('pharmacy', 'pharmacy')).toBe(true);
    expect(isPartnerEligibleForPlan('pharmacy', 'hospital')).toBe(false);
    expect(() => assertPartnerEligibleForPlan('lab', 'clinic')).toThrow(ConflictException);
  });

  it('evaluates 7-day trial window accurately using server time', () => {
    const start = new Date('2027-01-01T00:00:00Z');

    const day1 = evaluateTrialWindow({
      trialStartedAt: start,
      now: new Date('2027-01-01T12:00:00Z'),
    });
    expect(day1.isExpired).toBe(false);
    expect(day1.remainingDays).toBe(7);

    const day6 = evaluateTrialWindow({
      trialStartedAt: start,
      now: new Date('2027-01-06T00:00:01Z'),
    });
    expect(day6.isExpired).toBe(false);
    expect(day6.remainingDays).toBe(2);

    const expired = evaluateTrialWindow({
      trialStartedAt: start,
      now: new Date('2027-01-08T00:00:00Z'),
    });
    expect(expired.isExpired).toBe(true);
    expect(expired.remainingDays).toBe(0);
  });
});
