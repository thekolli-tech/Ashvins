import type { AuthenticatedUser } from '../auth/auth.types';
import type { CareAlertsService } from '../care-alerts/care-alerts.service';
import type { DatabaseService } from '../database/database.service';
import { EscalationWorkerService } from './escalation-worker.service';
import { NOTIFICATION_CATEGORIES } from './notification-outbox.service';
import { buildSafeCategoryPushPayload } from './notification-payload';

const ACTOR: AuthenticatedUser = {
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

describe('EscalationWorkerService & safe FCM payloads', () => {
  it('builds lock-screen-safe, category-specific Android payloads with zero PHI', () => {
    for (const category of NOTIFICATION_CATEGORIES) {
      const payload = buildSafeCategoryPushPayload({
        category,
        resourceType: 'test_resource',
        resourceId: 'res-1',
        eventId: 'evt-1',
      });
      expect(payload.title).toBe('Jiya One');
      expect(payload.channelId).toBe(category);
      expect(payload.data.category).toBe(category);
      expect(payload.data.deepLink).toMatch(/^\//);
      expect(payload.body).not.toMatch(/mg|tablet|paracetamol|metformin|cancer|diagnosis/i);
    }
  });

  it('skips rows already claimed by a concurrent worker and isolates per-item failures', async () => {
    const rows = [
      { id: 'd-1', alertId: 'a-1', recipientId: ACTOR.id, channel: 'push', attemptCount: 0, eventId: 'e-1' },
      { id: 'd-2', alertId: 'a-2', recipientId: ACTOR.id, channel: 'push', attemptCount: 0, eventId: 'e-2' },
      { id: 'd-3', alertId: 'a-3', recipientId: ACTOR.id, channel: 'push', attemptCount: 0, eventId: 'e-3' },
    ];

    let claimCall = 0;
    const tx = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue(rows),
          }),
        }),
      }),
      update: jest.fn().mockImplementation(() => ({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            returning: jest.fn().mockImplementation(async () => {
              claimCall += 1;
              // Simulate row d-1 already claimed by another concurrent worker
              return claimCall === 1 ? [] : [{ id: `claimed-${claimCall}` }];
            }),
          }),
        }),
      })),
    };

    const fakeDb = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;
    const fakeCareAlerts = {
      dispatchAlertPushIdempotent: jest
        .fn()
        // d-2 throws ambiguous timeout (terminal, must NOT retry)
        .mockRejectedValueOnce(new Error('Request timed out'))
        // d-3 succeeds and reports 1 invalidated token
        .mockResolvedValueOnce({
          status: 'sent',
          attemptedDevices: 2,
          acceptedDevices: 1,
          invalidatedDevices: 1,
        }),
    } as unknown as CareAlertsService;

    const worker = new EscalationWorkerService(fakeDb, fakeCareAlerts);
    const summary = await worker.processDuePushDeliveries(ACTOR, new Date('2027-01-01T10:00:00Z'));

    expect(summary).toEqual({
      claimed: 2,
      sent: 1,
      retried: 0,
      failed: 1,
      skipped: 1,
      invalidTokens: 1,
    });
    expect(fakeCareAlerts.dispatchAlertPushIdempotent).toHaveBeenCalledTimes(2);
  });

  it('retries definite network failures with bounded backoff until MAX_DELIVERY_ATTEMPTS', async () => {
    const row = { id: 'd-1', alertId: 'a-1', recipientId: ACTOR.id, channel: 'push', attemptCount: 1, eventId: null };
    const tx = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([row]),
          }),
        }),
      }),
      update: jest.fn().mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([{ id: 'd-1' }]),
          }),
        }),
      }),
    };
    const fakeDb = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;
    const fakeCareAlerts = {
      dispatchAlertPushIdempotent: jest.fn().mockRejectedValue({ code: 'ECONNREFUSED' }),
    } as unknown as CareAlertsService;

    const worker = new EscalationWorkerService(fakeDb, fakeCareAlerts);
    const summary = await worker.processDuePushDeliveries(ACTOR, new Date('2027-01-01T10:00:00Z'));
    expect(summary.retried).toBe(1);
    expect(summary.failed).toBe(0);
  });

  it('terminally fails definite errors once MAX_DELIVERY_ATTEMPTS is reached (no infinite loop)', async () => {
    const row = { id: 'd-1', alertId: 'a-1', recipientId: ACTOR.id, channel: 'push', attemptCount: 3, eventId: null };
    const tx = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue([row]),
          }),
        }),
      }),
      update: jest.fn().mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([{ id: 'd-1' }]),
          }),
        }),
      }),
    };
    const fakeDb = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;
    const fakeCareAlerts = {
      dispatchAlertPushIdempotent: jest.fn().mockResolvedValue({
        status: 'failed',
        attemptedDevices: 1,
        acceptedDevices: 0,
        invalidatedDevices: 0,
      }),
    } as unknown as CareAlertsService;

    const worker = new EscalationWorkerService(fakeDb, fakeCareAlerts);
    const summary = await worker.processDuePushDeliveries(ACTOR, new Date('2027-01-01T10:00:00Z'));
    expect(summary.retried).toBe(0);
    expect(summary.failed).toBe(1);
  });

  it('runConnectedSweep orchestrates discover -> delivery record -> in-app -> push with failure isolation', async () => {
    const discovered = [
      { alertId: 'a-1', patientId: 'p-1', alertType: 'missed_dose', createdBy: ACTOR.id, createdAt: new Date() },
      { alertId: 'a-2', patientId: 'p-2', alertType: 'missed_dose', createdBy: ACTOR.id, createdAt: new Date() },
    ];
    const tx = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValueOnce(discovered).mockResolvedValueOnce([]),
          }),
        }),
      }),
    };
    const fakeDb = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;
    const fakeCareAlerts = { dispatchAlertPushIdempotent: jest.fn() } as unknown as CareAlertsService;
    const fakeEscalation = {
      recordEscalationDelivery: jest
        .fn()
        .mockResolvedValueOnce({ delivered: true, duplicate: false })
        .mockRejectedValueOnce(new Error('transient db error')),
    };
    const fakeOutbox = {
      enqueueInAppNotification: jest
        .fn()
        .mockResolvedValueOnce({ created: true, duplicate: false, suppressed: false, id: 'in-1' }),
    };

    const worker = new EscalationWorkerService(
      fakeDb,
      fakeCareAlerts,
      fakeEscalation as never,
      fakeOutbox as never,
    );
    const summary = await worker.runConnectedSweep(ACTOR, new Date('2027-01-01T10:00:00Z'), 25);
    expect(summary.discoveredAlerts).toBe(2);
    expect(summary.queuedDeliveries).toBe(1);
    expect(summary.inAppCreated).toBe(1);
    expect(summary.alertErrors).toBe(1);
  });
});
