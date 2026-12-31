import type { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { FirebaseAdminService } from '../auth/firebase-admin.service';
import { CareAlertsService } from '../care-alerts/care-alerts.service';
import type { DatabaseService } from '../database/database.service';
import { EscalationService } from './escalation.service';

interface DeliveryRow {
  id: string;
  alertId: string;
  recipientId: string;
  channel: string;
  deliveryStatus: string;
  deliveredAt?: Date | null;
}

interface DeviceRow {
  id: string;
  userId: string;
  pushToken: string | null;
  revokedAt: Date | null;
}

function makeInMemoryDb(initialDevices: DeviceRow[]) {
  const deliveries: DeliveryRow[] = [];
  const devices: DeviceRow[] = initialDevices.map((d) => ({ ...d }));
  const rlsContexts: Array<{ userId: string }> = [];

  const tx = {
    select: () => ({
      from: (table: unknown) => ({
        where: () => {
          const isDevices = String((table as Record<symbol, unknown>)?.[Symbol.for('drizzle:Name')] ?? '').includes('app_devices');
          if (isDevices) {
            return Promise.resolve(devices.filter((d) => d.revokedAt === null));
          }
          return {
            limit: async () => deliveries.slice(0, 1),
          };
        },
      }),
    }),
    insert: () => ({
      values: (val: Record<string, unknown>) => {
        const row: DeliveryRow = {
          id: `del-${deliveries.length + 1}`,
          alertId: String(val.alertId),
          recipientId: String(val.recipientId),
          channel: String(val.channel),
          deliveryStatus: String(val.deliveryStatus),
          deliveredAt: (val.deliveredAt as Date | null) ?? null,
        };
        deliveries.push(row);
        return {
          returning: async () => [{ id: row.id }],
        };
      },
    }),
    update: (table: unknown) => ({
      set: (val: Record<string, unknown>) => ({
        where: async () => {
          const isDevices = String((table as Record<symbol, unknown>)?.[Symbol.for('drizzle:Name')] ?? '').includes('app_devices');
          if (isDevices && devices[0]) {
            devices[0].pushToken = (val.pushToken as string | null) ?? null;
            devices[0].revokedAt = (val.revokedAt as Date | null) ?? null;
          } else if (deliveries[0]) {
            if (val.deliveryStatus) deliveries[0].deliveryStatus = String(val.deliveryStatus);
            if ('deliveredAt' in val) deliveries[0].deliveredAt = (val.deliveredAt as Date | null) ?? null;
          }
          return [];
        },
      }),
    }),
  };

  const dbService = {
    withRls: jest.fn(async (ctx: { userId: string }, fn: (t: typeof tx) => Promise<unknown>) => {
      rlsContexts.push(ctx);
      return fn(tx);
    }),
  } as unknown as DatabaseService;

  return { dbService, deliveries, devices, rlsContexts };
}

describe('EscalationService + CareAlertsService integration', () => {
  const actor: AuthenticatedUser = {
    id: '22222222-2222-4222-8222-222222222222',
    firebaseUid: 'fb-uid-1',
    fullName: 'Test Patient',
    phone: '+917013010045',
    email: null,
    status: 'active',
    roles: ['PATIENT'],
    onboardingCompleted: true,
    patientProfileId: '33333333-3333-4333-8333-333333333333',
  };

  const input = {
    patientId: actor.patientProfileId!,
    alertId: '11111111-1111-4111-8111-111111111111',
    recipientId: actor.id,
    channel: 'push' as const,
  };

  it('queues delivery, dispatches lock-screen-safe push, updates row to sent, and suppresses duplicates', async () => {
    const { dbService, deliveries, rlsContexts } = makeInMemoryDb([
      {
        id: 'dev-1',
        userId: actor.id,
        pushToken: 'valid-fcm-token-long-enough-12345',
        revokedAt: null,
      },
    ]);
    const recordEvent = jest.fn().mockResolvedValue(undefined);
    const auditService = { recordEvent } as unknown as AuditService;
    const sendPushNotification = jest.fn().mockResolvedValue({
      accepted: true,
      invalidToken: false,
      messageId: 'msg-123',
    });
    const firebaseAdmin = {
      isConfigured: () => true,
      sendPushNotification,
    } as unknown as FirebaseAdminService;

    const careAlertsService = new CareAlertsService(dbService, firebaseAdmin);
    const escalationService = new EscalationService(dbService, auditService, careAlertsService);

    const first = await escalationService.recordEscalationDelivery(actor, input);
    expect(first.delivered).toBe(true);
    expect(first.duplicate).toBe(false);
    expect(first.pushResult?.status).toBe('sent');
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]?.deliveryStatus).toBe('sent');
    expect(sendPushNotification).toHaveBeenCalledTimes(1);
    expect(sendPushNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Jiya One',
        body: 'You have a scheduled care check-in alert. Open Jiya One to view the details.',
      }),
    );
    expect(recordEvent).toHaveBeenCalledTimes(1);
    expect(rlsContexts.every((c) => c.userId === actor.id)).toBe(true);

    // Duplicate retry must be suppressed without sending a second push or inserting a second row
    const second = await escalationService.recordEscalationDelivery(actor, input);
    expect(second.delivered).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(deliveries).toHaveLength(1);
    expect(sendPushNotification).toHaveBeenCalledTimes(1);
  });

  it('revokes invalid FCM token and marks delivery row failed', async () => {
    const { dbService, deliveries, devices } = makeInMemoryDb([
      {
        id: 'dev-1',
        userId: actor.id,
        pushToken: 'stale-fcm-token-long-enough-12345',
        revokedAt: null,
      },
    ]);
    const auditService = { recordEvent: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const firebaseAdmin = {
      isConfigured: () => true,
      sendPushNotification: jest.fn().mockResolvedValue({
        accepted: false,
        invalidToken: true,
        errorCode: 'messaging/registration-token-not-registered',
      }),
    } as unknown as FirebaseAdminService;

    const careAlertsService = new CareAlertsService(dbService, firebaseAdmin);
    const escalationService = new EscalationService(dbService, auditService, careAlertsService);

    const res = await escalationService.recordEscalationDelivery(actor, input);
    expect(res.delivered).toBe(true);
    expect(res.pushResult?.invalidatedDevices).toBe(1);
    expect(devices[0]?.pushToken).toBeNull();
    expect(devices[0]?.revokedAt).toBeInstanceOf(Date);
    expect(deliveries[0]?.deliveryStatus).toBe('failed');
  });
});
