import type { FirebaseAdminService } from '../auth/firebase-admin.service';
import type { DatabaseService } from '../database/database.service';
import { CareAlertsService } from './care-alerts.service';

function makeMockDb(opts: {
  existingDelivery?: { id: string; deliveryStatus: string } | null;
  devices?: Array<{ id: string; pushToken: string | null }>;
}) {
  const inserted: unknown[] = [];
  const updated: unknown[] = [];
  let selectCall = 0;

  const tx = {
    select: () => ({
      from: () => ({
        where: () => {
          selectCall += 1;
          if (selectCall === 1) {
            return {
              limit: async () => (opts.existingDelivery ? [opts.existingDelivery] : []),
            };
          }
          return Promise.resolve(opts.devices ?? []);
        },
      }),
    }),
    insert: () => ({
      values: async (val: unknown) => {
        inserted.push(val);
        return [];
      },
    }),
    update: () => ({
      set: (val: unknown) => ({
        where: async () => {
          updated.push(val);
          return [];
        },
      }),
    }),
  };

  const dbService = {
    withRls: jest.fn(async (_ctx: unknown, fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  } as unknown as DatabaseService;

  return { dbService, inserted, updated };
}

describe('CareAlertsService', () => {
  const baseParams = {
    alertId: '11111111-1111-4111-8111-111111111111',
    recipientId: '22222222-2222-4222-8222-222222222222',
    recipientPhone: '+917013010045',
    recipientRoles: ['PATIENT' as const],
  };

  it('suppresses duplicate push notifications when alert+recipient already sent', async () => {
    const { dbService } = makeMockDb({
      existingDelivery: { id: 'd1', deliveryStatus: 'sent' },
    });
    const sendPushNotification = jest.fn();
    const firebaseAdmin = {
      isConfigured: () => true,
      sendPushNotification,
    } as unknown as FirebaseAdminService;

    const svc = new CareAlertsService(dbService, firebaseAdmin);
    const res = await svc.dispatchAlertPushIdempotent(baseParams);

    expect(res.status).toBe('suppressed_duplicate');
    expect(sendPushNotification).not.toHaveBeenCalled();
  });

  it('revokes invalid FCM tokens returned by Firebase Messaging', async () => {
    const { dbService, inserted, updated } = makeMockDb({
      existingDelivery: null,
      devices: [{ id: 'dev-1', pushToken: 'stale-fcm-token-long-enough-12345' }],
    });
    const firebaseAdmin = {
      isConfigured: () => true,
      sendPushNotification: jest.fn().mockResolvedValue({
        accepted: false,
        invalidToken: true,
        errorCode: 'messaging/registration-token-not-registered',
      }),
    } as unknown as FirebaseAdminService;

    const svc = new CareAlertsService(dbService, firebaseAdmin);
    const res = await svc.dispatchAlertPushIdempotent(baseParams);

    expect(res).toEqual({
      status: 'failed',
      attemptedDevices: 1,
      acceptedDevices: 0,
      invalidatedDevices: 1,
    });
    expect(updated).toHaveLength(1);
    expect(updated[0]).toMatchObject({ pushToken: null });
    expect(inserted[0]).toMatchObject({ deliveryStatus: 'failed' });
  });

  it('dispatches lock-screen-safe push notifications and records delivery', async () => {
    const { dbService, inserted } = makeMockDb({
      existingDelivery: null,
      devices: [{ id: 'dev-1', pushToken: 'valid-fcm-token-long-enough-12345' }],
    });
    const sendPushNotification = jest.fn().mockResolvedValue({
      accepted: true,
      invalidToken: false,
      messageId: 'msg-1',
    });
    const firebaseAdmin = {
      isConfigured: () => true,
      sendPushNotification,
    } as unknown as FirebaseAdminService;

    const svc = new CareAlertsService(dbService, firebaseAdmin);
    const res = await svc.dispatchAlertPushIdempotent(baseParams);

    expect(res.status).toBe('sent');
    expect(sendPushNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Jiya One',
        body: 'Please open Jiya One to review your care reminder.',
      }),
    );
    expect(inserted[0]).toMatchObject({ deliveryStatus: 'sent' });
  });
});
