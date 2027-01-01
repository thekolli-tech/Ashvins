import { BadRequestException, ConflictException } from '@nestjs/common';

export const PARTNER_PRICING_CATEGORIES = ['pharmacy', 'clinic', 'lab', 'hospital'] as const;
export type PartnerPricingCategory = (typeof PARTNER_PRICING_CATEGORIES)[number];

export const DEFAULT_GST_RATE_PCT = 18;
export const PARTNER_FREE_TRIAL_DAYS = 7;

export interface GstBreakdown {
  baseAmountMinor: number;
  gstRatePct: number;
  gstAmountMinor: number;
  totalAmountMinor: number;
  currency: 'INR';
  gstIncluded: false;
}

/**
 * Calculates GST separately on top of the base INR minor-unit price (paise).
 * Never silently folds GST into the displayed base price.
 */
export function calculateGstBreakdown(
  baseAmountMinor: number,
  gstRatePct = DEFAULT_GST_RATE_PCT,
): GstBreakdown {
  if (!Number.isInteger(baseAmountMinor) || baseAmountMinor < 0) {
    throw new BadRequestException('Base amount must be a non-negative integer in paise.');
  }
  const gstAmountMinor = Math.round((baseAmountMinor * gstRatePct) / 100);
  return {
    baseAmountMinor,
    gstRatePct,
    gstAmountMinor,
    totalAmountMinor: baseAmountMinor + gstAmountMinor,
    currency: 'INR',
    gstIncluded: false,
  };
}

/**
 * Calculates annual savings compared with paying monthly for 12 months.
 */
export function calculateAnnualSavingsMinor(
  monthlyAmountMinor: number,
  annualAmountMinor: number,
): number {
  return Math.max(0, monthlyAmountMinor * 12 - annualAmountMinor);
}

export function isPartnerEligibleForPlan(
  partnerCategory: PartnerPricingCategory,
  planCategory: string | null | undefined,
): boolean {
  return Boolean(planCategory && planCategory === partnerCategory);
}

export function assertPartnerEligibleForPlan(
  partnerCategory: PartnerPricingCategory,
  planCategory: string | null | undefined,
): void {
  if (!isPartnerEligibleForPlan(partnerCategory, planCategory)) {
    throw new ConflictException(
      `Plan category '${planCategory ?? 'unknown'}' is not eligible for partner type '${partnerCategory}'.`,
    );
  }
}

export interface TrialWindowStatus {
  trialStartedAt: string;
  trialEndsAt: string;
  isExpired: boolean;
  remainingDays: number;
}

/**
 * Evaluates a server-side 7-day free trial window.
 * Never grants paid-only entitlements after expiration.
 */
export function evaluateTrialWindow(params: {
  trialStartedAt: Date;
  trialDays?: number;
  now?: Date;
}): TrialWindowStatus {
  const days = params.trialDays ?? PARTNER_FREE_TRIAL_DAYS;
  const now = params.now ?? new Date();
  const endsAt = new Date(params.trialStartedAt.getTime() + days * 24 * 60 * 60 * 1000);
  const remainingMs = endsAt.getTime() - now.getTime();
  const isExpired = remainingMs <= 0;
  const remainingDays = isExpired ? 0 : Math.ceil(remainingMs / (24 * 60 * 60 * 1000));

  return {
    trialStartedAt: params.trialStartedAt.toISOString(),
    trialEndsAt: endsAt.toISOString(),
    isExpired,
    remainingDays,
  };
}
