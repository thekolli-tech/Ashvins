import { Injectable, Logger } from '@nestjs/common';
import { and, appDevices, eq, isNull, notificationDeliveries } from '@g-health/database';
import type { UserRole } from '@g-health/shared-types';
import { FirebaseAdminService } from '../auth/firebase-admin.service';
import { DatabaseService } from '../database/database.service';

export interface DispatchPushResult {
  status: 'sent' | 'suppressed_duplicate' | 'no_active_device' | 'failed';
  attemptedDevices: number;
  acceptedDevices: number;
  invalidatedDevices: number;
}

const DEFAULT_LOCKSCREEN_SAFE_BODY = 'Please open Jiya One to review your care reminder.';

/**
 * Coordinates idempotent, lock-screen-safe FCM push dispatch for care alerts
 * strictly inside the recipient's RLS context, and revokes invalid FCM tokens.
 *
 * Updates an existing 'queued' notification_deliveries row (if created by EscalationService)
 * instead of inserting a duplicate row.
 */
@Injectable()
export class CareAlertsService {
  private readonly logger = new Logger(CareAlertsService.name);

  constructor(
    private readonly dbService: DatabaseService,
    private readonly firebaseAdmin: FirebaseAdminService,
  ) {}

  async dispatchAlertPushIdempotent(params: {
    alertId: string;
    recipientId: string;
    recipientPhone: string;
    recipientRoles: UserRole[];
    title?: string;
    safeBody?: string;
  }): Promise<DispatchPushResult> {
    if (!this.firebaseAdmin.isConfigured()) {
      this.logger.warn('FCM dispatch skipped: Firebase Admin SDK is not configured.');
      return { status: 'failed', attemptedDevices: 0, acceptedDevices: 0, invalidatedDevices: 0 };
    }

    return this.dbService.withRls(
      {
        userId: params.recipientId,
        userPhone: params.recipientPhone,
        roles: params.recipientRoles,
        partnerIds: [],
      },
      async (tx) => {
        // Idempotency guard: never send duplicate push notifications for the same alert + recipient.
        const [existing] = await tx
          .select({
            id: notificationDeliveries.id,
            deliveryStatus: notificationDeliveries.deliveryStatus,
          })
          .from(notificationDeliveries)
          .where(
            and(
              eq(notificationDeliveries.alertId, params.alertId),
              eq(notificationDeliveries.recipientId, params.recipientId),
              eq(notificationDeliveries.channel, 'push'),
            ),
          )
          .limit(1);

        if (
          existing &&
          (existing.deliveryStatus === 'sent' || existing.deliveryStatus === 'delivered')
        ) {
          return {
            status: 'suppressed_duplicate',
            attemptedDevices: 0,
            acceptedDevices: 0,
            invalidatedDevices: 0,
          };
        }

        const recordStatus = async (
          deliveryStatus: 'sent' | 'failed' | 'suppressed',
          deliveredAt: Date | null,
        ) => {
          if (existing?.id) {
            await tx
              .update(notificationDeliveries)
              .set({ deliveryStatus, deliveredAt })
              .where(eq(notificationDeliveries.id, existing.id));
          } else {
            await tx.insert(notificationDeliveries).values({
              alertId: params.alertId,
              recipientId: params.recipientId,
              channel: 'push',
              deliveryStatus,
              deliveredAt,
            });
          }
        };

        const devices = await tx
          .select({ id: appDevices.id, pushToken: appDevices.pushToken })
          .from(appDevices)
          .where(and(eq(appDevices.userId, params.recipientId), isNull(appDevices.revokedAt)));

        const pushDevices = devices.filter((d) =>
          Boolean(d.pushToken && d.pushToken.trim().length >= 20),
        );
        if (pushDevices.length === 0) {
          await recordStatus('suppressed', null);
          return {
            status: 'no_active_device',
            attemptedDevices: 0,
            acceptedDevices: 0,
            invalidatedDevices: 0,
          };
        }

        let acceptedDevices = 0;
        let invalidatedDevices = 0;

        for (const device of pushDevices) {
          const res = await this.firebaseAdmin.sendPushNotification({
            token: device.pushToken!,
            title: params.title ?? 'Jiya One',
            body: params.safeBody ?? DEFAULT_LOCKSCREEN_SAFE_BODY,
            data: { alertId: params.alertId, type: 'care_alert' },
          });

          if (res.accepted) {
            acceptedDevices += 1;
          } else if (res.invalidToken) {
            invalidatedDevices += 1;
            await tx
              .update(appDevices)
              .set({ pushToken: null, revokedAt: new Date(), updatedAt: new Date() })
              .where(eq(appDevices.id, device.id));
          }
        }

        const now = new Date();
        const succeeded = acceptedDevices > 0;
        await recordStatus(succeeded ? 'sent' : 'failed', succeeded ? now : null);

        return {
          status: succeeded ? 'sent' : 'failed',
          attemptedDevices: pushDevices.length,
          acceptedDevices,
          invalidatedDevices,
        };
      },
    );
  }
}
