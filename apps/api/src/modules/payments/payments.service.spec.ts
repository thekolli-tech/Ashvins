import { createHmac } from 'node:crypto';
import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PaymentsService } from './payments.service';

const PATIENT: AuthenticatedUser = {
  id: '00000000-0000-0000-0000-000000000042',
  firebaseUid: 'fb-pat-42',
  fullName: 'Test Patient',
  phone: '+919000000042',
  email: null,
  status: 'active',
  roles: ['PATIENT'],
  patientProfileId: '00000000-0000-0000-0000-000000000142',
  onboardingCompleted: true,
};

describe('PaymentsService', () => {
  it('rejects inactive pricing plans before calling the payment gateway', async () => {
    const mockTx = {
      execute: jest.fn(async () => ({
        rows: [
          {
            id: 'plan-1',
            plan_code: 'jiya-plus-monthly',
            name: 'Jiya Plus',
            description: null,
            billing_interval: 'monthly',
            currency: 'INR',
            amount_minor: 19900,
            trial_days: 7,
            entitlements: {},
            is_active: false,
          },
        ],
      })),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const razorpay = { createSandboxOrder: jest.fn(), isConfigured: () => false, getWebhookSecret: () => '' };
    const service = new PaymentsService(db as never, audit as never, razorpay as never);

    await expect(service.createSubscriptionCheckout(PATIENT, 'jiya-plus-monthly')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(razorpay.createSandboxOrder).not.toHaveBeenCalled();
  });

  it('rejects webhooks with invalid HMAC signature', async () => {
    const db = { getClient: jest.fn() };
    const audit = { recordEvent: jest.fn() };
    const razorpay = { getWebhookSecret: () => 'test-webhook-secret', isConfigured: () => true };
    const service = new PaymentsService(db as never, audit as never, razorpay as never);

    await expect(
      service.handleWebhook({
        rawBody: '{"eventId":"evt_1"}',
        signature: '0'.repeat(64),
        provider: 'razorpay',
        eventId: 'evt_1',
        eventType: 'payment.captured',
        amountMinor: 19900,
        currency: 'INR',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('suppresses duplicate webhook replays idempotently', async () => {
    const rawBody = JSON.stringify({ eventId: 'evt_dup_1' });
    const secret = 'test-webhook-secret';
    const sig = createHmac('sha256', secret).update(rawBody).digest('hex');

    const mockTx = {
      execute: jest.fn(async (q: unknown) => {
        const text = String(q);
        if (text.includes('set_config')) return { rows: [] };
        return { rows: [{ id: 'already-exists' }] };
      }),
    };
    const db = {
      getClient: () => ({
        transaction: async (fn: (tx: unknown) => unknown) => fn(mockTx),
      }),
    };
    const audit = { recordEvent: jest.fn() };
    const razorpay = { getWebhookSecret: () => secret, isConfigured: () => true };
    const service = new PaymentsService(db as never, audit as never, razorpay as never);

    const res = await service.handleWebhook({
      rawBody,
      signature: sig,
      provider: 'razorpay',
      eventId: 'evt_dup_1',
      eventType: 'payment.captured',
      amountMinor: 19900,
      currency: 'INR',
    });

    expect(res).toEqual({ processed: false, duplicate: true });
  });

  it('denies non-admin users from approving refunds or listing all subscriptions', async () => {
    const db = { withRls: jest.fn() };
    const audit = { recordEvent: jest.fn() };
    const razorpay = { isConfigured: () => false, getWebhookSecret: () => '' };
    const service = new PaymentsService(db as never, audit as never, razorpay as never);

    await expect(service.listAllSubscriptionsForAdmin(PATIENT)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.reviewRefundRequest(PATIENT, 'ref-1', 'APPROVED')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
