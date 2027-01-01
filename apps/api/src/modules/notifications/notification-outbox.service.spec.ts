import {
  classifyDeliveryError,
  computeNextRetryAt,
  isRetryableDeliveryError,
  isWithinQuietHours,
  MAX_DELIVERY_ATTEMPTS,
  NotificationOutboxService,
} from './notification-outbox.service';
import type { DatabaseService } from '../database/database.service';
import type { AuthenticatedUser } from '../auth/auth.types';

const USER_A: AuthenticatedUser = {
  id: '10000000-0000-4000-8000-000000000001',
  firebaseUid: 'uid-a',
  fullName: 'Test User',
  phone: '+917013010045',
  email: null,
  status: 'active',
  roles: ['PATIENT'],
  onboardingCompleted: true,
  patientProfileId: '30000000-0000-4000-8000-000000000009',
};

describe('NotificationOutboxService & helpers', () => {
  it('computes bounded retry backoff schedule (0, +2m, +10m, +30m, then null)', () => {
    const base = new Date('2027-01-01T10:00:00Z');
    expect(computeNextRetryAt(0, base)?.toISOString()).toBe('2027-01-01T10:00:00.000Z');
    expect(computeNextRetryAt(1, base)?.toISOString()).toBe('2027-01-01T10:02:00.000Z');
    expect(computeNextRetryAt(2, base)?.toISOString()).toBe('2027-01-01T10:10:00.000Z');
    expect(computeNextRetryAt(3, base)?.toISOString()).toBe('2027-01-01T10:30:00.000Z');
    expect(computeNextRetryAt(MAX_DELIVERY_ATTEMPTS, base)).toBeNull();
  });

  it('classifies errors safely and does not auto-retry ambiguous timeouts or invalid tokens', () => {
    expect(classifyDeliveryError(new Error('Request timed out'))).toBe('TIMEOUT_AMBIGUOUS');
    expect(classifyDeliveryError({ code: 'messaging/registration-token-not-registered' })).toBe('INVALID_TOKEN');
    expect(classifyDeliveryError({ code: 'ECONNREFUSED' })).toBe('NETWORK_ERROR');
    expect(classifyDeliveryError(new Error('Upstream HTTP 503'))).toBe('UPSTREAM_5XX');
    expect(classifyDeliveryError('boom')).toBe('UNKNOWN_ERROR');

    expect(isRetryableDeliveryError('NETWORK_ERROR')).toBe(true);
    expect(isRetryableDeliveryError('UPSTREAM_5XX')).toBe(true);
    expect(isRetryableDeliveryError('TIMEOUT_AMBIGUOUS')).toBe(false);
    expect(isRetryableDeliveryError('INVALID_TOKEN')).toBe(false);
  });

  it('enforces timezone-aware quiet hours overnight while exempting urgent care_alerts', () => {
    // 2027-01-01T18:00:00Z === 23:30 IST
    const lateNightIst = new Date('2027-01-01T18:00:00Z');
    expect(
      isWithinQuietHours({
        now: lateNightIst,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        timezone: 'Asia/Kolkata',
        category: 'appointments',
      }),
    ).toBe(true);

    // Urgent care_alerts are never suppressed by quiet hours.
    expect(
      isWithinQuietHours({
        now: lateNightIst,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        timezone: 'Asia/Kolkata',
        category: 'care_alerts',
      }),
    ).toBe(false);

    // 2027-01-01T04:00:00Z === 09:30 IST (outside quiet hours)
    const morningIst = new Date('2027-01-01T04:00:00Z');
    expect(
      isWithinQuietHours({
        now: morningIst,
        quietHoursStart: '22:00',
        quietHoursEnd: '07:00',
        timezone: 'Asia/Kolkata',
        category: 'appointments',
      }),
    ).toBe(false);
  });

  it('transitions delivery outcomes safely (retryable vs terminal ambiguous timeout)', async () => {
    const updateWhere = jest.fn().mockResolvedValue(undefined);
    const updateSet = jest.fn().mockReturnValue({ where: updateWhere });
    const fakeDb = {
      withRls: jest.fn(async (_ctx, fn) => fn({ update: jest.fn().mockReturnValue({ set: updateSet }) })),
    } as unknown as DatabaseService;

    const svc = new NotificationOutboxService(fakeDb);
    const now = new Date('2027-01-01T10:00:00Z');

    const retry = await svc.recordDeliveryOutcome(USER_A, {
      deliveryId: '20000000-0000-4000-8000-000000000001',
      recipientId: USER_A.id,
      currentAttemptCount: 0,
      succeeded: false,
      errorCode: 'NETWORK_ERROR',
      now,
    });
    expect(retry.deliveryStatus).toBe('queued');
    expect(retry.attemptCount).toBe(1);
    expect(retry.nextRetryAt?.toISOString()).toBe('2027-01-01T10:02:00.000Z');

    const ambiguous = await svc.recordDeliveryOutcome(USER_A, {
      deliveryId: '20000000-0000-4000-8000-000000000001',
      recipientId: USER_A.id,
      currentAttemptCount: 0,
      succeeded: false,
      errorCode: 'TIMEOUT_AMBIGUOUS',
      now,
    });
    expect(ambiguous.deliveryStatus).toBe('failed');
    expect(ambiguous.nextRetryAt).toBeNull();
  });

  it('suppresses duplicate in-app notification creation when eventId already exists', async () => {
    const selectLimit = jest.fn();
    // First select: preferences (none); second select: existing eventId found
    selectLimit.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'existing-id' }]);
    const tx = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({ limit: selectLimit }),
        }),
      }),
      insert: jest.fn(),
    };
    const fakeDb = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;

    const svc = new NotificationOutboxService(fakeDb);
    const res = await svc.enqueueInAppNotification(USER_A, {
      recipientId: USER_A.id,
      eventId: 'evt-1',
      category: 'appointments',
      title: 'Jiya One',
      safeBody: 'You have an upcoming appointment update.',
    });
    expect(res).toEqual({ created: false, duplicate: true, suppressed: false, id: 'existing-id' });
    expect(tx.insert).not.toHaveBeenCalled();
  });
});
