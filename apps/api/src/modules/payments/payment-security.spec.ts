import { createHmac } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  assertValidSubscriptionTransition,
  isGracePeriodExpired,
  validateRefundRequest,
  verifyWebhookSignature,
} from './payment-security';

describe('M8 payment security, subscriptions & refunds', () => {
  const secret = 'test_webhook_secret_value_12345';
  const rawBody = JSON.stringify({ event: 'subscription.activated', event_id: 'evt_1' });

  it('verifies valid HMAC-SHA256 webhook signatures and rejects invalid/tampered/malformed ones', () => {
    const validSig = createHmac('sha256', secret).update(rawBody).digest('hex');
    expect(
      verifyWebhookSignature({ rawBody, providedSignature: validSig, webhookSecret: secret }),
    ).toBe(true);
    expect(
      verifyWebhookSignature({
        rawBody: rawBody + ' ',
        providedSignature: validSig,
        webhookSecret: secret,
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        rawBody,
        providedSignature: '0'.repeat(64),
        webhookSecret: secret,
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({ rawBody, providedSignature: 'not-hex', webhookSecret: secret }),
    ).toBe(false);
    expect(verifyWebhookSignature({ rawBody, providedSignature: validSig, webhookSecret: '' })).toBe(false);
  });

  it('enforces valid subscription lifecycle transitions and idempotent retries', () => {
    expect(() => assertValidSubscriptionTransition('CREATED', 'PENDING_PAYMENT')).not.toThrow();
    expect(() => assertValidSubscriptionTransition('PENDING_PAYMENT', 'ACTIVE')).not.toThrow();
    expect(() => assertValidSubscriptionTransition('ACTIVE', 'ACTIVE')).not.toThrow();
    expect(() => assertValidSubscriptionTransition('ACTIVE', 'PAST_DUE')).not.toThrow();
    expect(() => assertValidSubscriptionTransition('PAST_DUE', 'EXPIRED')).not.toThrow();
    expect(() => assertValidSubscriptionTransition('ACTIVE', 'CANCELLED')).not.toThrow();

    expect(() => assertValidSubscriptionTransition('CANCELLED', 'ACTIVE')).toThrow(ConflictException);
    expect(() => assertValidSubscriptionTransition('CREATED', 'ACTIVE')).toThrow(ConflictException);
    expect(() => assertValidSubscriptionTransition('EXPIRED', 'ACTIVE')).toThrow(ConflictException);
  });

  it('enforces refund amount caps, prevents over-refunding, and checks grace period expiry', () => {
    expect(
      validateRefundRequest({
        paidAmountMinor: 49900,
        alreadyRefundedMinor: 10000,
        requestedAmountMinor: 20000,
        reason: 'Customer cancelled within window.',
      }),
    ).toEqual({ ok: true, remainingAfterMinor: 19900 });

    expect(() =>
      validateRefundRequest({
        paidAmountMinor: 49900,
        alreadyRefundedMinor: 40000,
        requestedAmountMinor: 20000,
        reason: 'Duplicate partial refund',
      }),
    ).toThrow(ConflictException);

    expect(() =>
      validateRefundRequest({
        paidAmountMinor: 49900,
        alreadyRefundedMinor: 0,
        requestedAmountMinor: 0,
        reason: 'Invalid amount',
      }),
    ).toThrow(BadRequestException);

    expect(
      isGracePeriodExpired(new Date('2027-01-01T00:00:00Z'), new Date('2027-01-02T00:00:00Z')),
    ).toBe(true);
    expect(
      isGracePeriodExpired(new Date('2027-01-05T00:00:00Z'), new Date('2027-01-02T00:00:00Z')),
    ).toBe(false);
  });
});
