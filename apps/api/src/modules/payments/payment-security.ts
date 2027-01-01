import { createHmac, timingSafeEqual } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';

export const SUBSCRIPTION_STATUSES = [
  'CREATED',
  'PENDING_PAYMENT',
  'ACTIVE',
  'PAST_DUE',
  'PAUSED',
  'CANCELLED',
  'EXPIRED',
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const ALLOWED_SUBSCRIPTION_TRANSITIONS: Record<
  SubscriptionStatus,
  readonly SubscriptionStatus[]
> = {
  CREATED: ['PENDING_PAYMENT', 'CANCELLED'],
  PENDING_PAYMENT: ['ACTIVE', 'CANCELLED', 'EXPIRED'],
  ACTIVE: ['PAST_DUE', 'PAUSED', 'CANCELLED', 'EXPIRED'],
  PAST_DUE: ['ACTIVE', 'PAUSED', 'CANCELLED', 'EXPIRED'],
  PAUSED: ['ACTIVE', 'CANCELLED', 'EXPIRED'],
  CANCELLED: [],
  EXPIRED: ['PENDING_PAYMENT'],
};

export function assertValidSubscriptionTransition(
  from: SubscriptionStatus,
  to: SubscriptionStatus,
): void {
  if (from === to) return; // idempotent webhook retry
  if (!ALLOWED_SUBSCRIPTION_TRANSITIONS[from].includes(to)) {
    throw new ConflictException(`Invalid subscription transition from ${from} to ${to}.`);
  }
}

/**
 * Constant-time HMAC-SHA256 webhook signature verification over the raw request body.
 * Never logs webhook secrets or signature values.
 */
export function verifyWebhookSignature(params: {
  rawBody: string | Buffer;
  providedSignature: string;
  webhookSecret: string;
}): boolean {
  const secret = params.webhookSecret.trim();
  const provided = params.providedSignature.trim().toLowerCase();
  if (!secret || !provided || !/^[a-f0-9]{64}$/.test(provided)) {
    return false;
  }
  const expected = createHmac('sha256', secret).update(params.rawBody).digest('hex');
  const a = Buffer.from(provided, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Validates whether a refund request is eligible and bounded by the remaining refundable balance.
 */
export function validateRefundRequest(params: {
  paidAmountMinor: number;
  alreadyRefundedMinor: number;
  requestedAmountMinor: number;
  reason: string;
}): { ok: true; remainingAfterMinor: number } {
  if (!Number.isInteger(params.requestedAmountMinor) || params.requestedAmountMinor <= 0) {
    throw new BadRequestException('Refund amount must be a positive integer in minor units.');
  }
  if (!params.reason || params.reason.trim().length < 5) {
    throw new BadRequestException('A refund reason (at least 5 characters) is required.');
  }
  const remaining = params.paidAmountMinor - params.alreadyRefundedMinor;
  if (params.requestedAmountMinor > remaining) {
    throw new ConflictException(
      `Requested refund (${params.requestedAmountMinor}) exceeds refundable balance (${Math.max(0, remaining)}).`,
    );
  }
  return { ok: true, remainingAfterMinor: remaining - params.requestedAmountMinor };
}

/**
 * Evaluates whether a subscription in PAST_DUE has exceeded its grace period.
 */
export function isGracePeriodExpired(gracePeriodEnd: Date | null, now = new Date()): boolean {
  if (!gracePeriodEnd) return false;
  return now.getTime() >= gracePeriodEnd.getTime();
}
