import { Injectable, Optional } from '@nestjs/common';
import { and, eq, notificationDeliveries } from '@g-health/database';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CareAlertsService, type DispatchPushResult } from '../care-alerts/care-alerts.service';
import { DatabaseService } from '../database/database.service';

export interface EscalationThresholdConfig {
  missedReminderThresholdMinutes: number;
  missedCheckinThresholdMinutes: number;
  enabled: boolean;
}

export const DEFAULT_ESCALATION_CONFIG: EscalationThresholdConfig = {
  missedReminderThresholdMinutes: 60,
  missedCheckinThresholdMinutes: 120,
  enabled: true,
};

export function shouldEscalate(params: {
  scheduledAt: Date;
  now: Date;
  thresholdMinutes: number;
  enabled: boolean;
}): boolean {
  if (!params.enabled) return false;
  const elapsedMs = params.now.getTime() - params.scheduledAt.getTime();
  return elapsedMs >= params.thresholdMinutes * 60_000;
}

export function buildSafeEscalationMessage(): { title: 'Jiya One'; body: string } {
  return {
    title: 'Jiya One',
    body: 'You have a scheduled care check-in alert. Open Jiya One to view the details.',
  };
}

@Injectable()
export class EscalationService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
    @Optional() private readonly careAlertsService?: CareAlertsService,
  ) {}

  /**
   * Records a lock-screen-safe escalation notification delivery only if one does
   * not already exist for (alertId, recipientId, channel) — preventing duplicates.
   * For push notifications, dispatches through CareAlertsService.dispatchAlertPushIdempotent().
   */
  async recordEscalationDelivery(
    actor: AuthenticatedUser,
    input: {
      patientId: string;
      alertId: string;
      recipientId: string;
      channel: 'push' | 'in_app' | 'sms' | 'whatsapp';
    },
  ): Promise<{ delivered: boolean; duplicate: boolean; pushResult?: DispatchPushResult }> {
    const queued = await this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const existing = await tx
          .select({ id: notificationDeliveries.id })
          .from(notificationDeliveries)
          .where(
            and(
              eq(notificationDeliveries.alertId, input.alertId),
              eq(notificationDeliveries.recipientId, input.recipientId),
              eq(notificationDeliveries.channel, input.channel),
            ),
          )
          .limit(1);

        if (existing.length > 0) {
          return { delivered: false, duplicate: true };
        }

        const [created] = await tx
          .insert(notificationDeliveries)
          .values({
            alertId: input.alertId,
            recipientId: input.recipientId,
            channel: input.channel,
            deliveryStatus: 'queued',
          })
          .returning({ id: notificationDeliveries.id });

        await this.auditService.recordEvent(tx, {
          actorId: actor.id,
          patientId: input.patientId,
          action: 'ESCALATION_NOTIFICATION_QUEUED',
          resourceType: 'notification_delivery',
          resourceId: created?.id ?? null,
          metadata: {
            channel: input.channel,
            note: 'Missed reminder is not proof medication was not taken.',
          },
        });

        return { delivered: true, duplicate: false };
      },
    );

    if (queued.duplicate || input.channel !== 'push' || !this.careAlertsService) {
      return queued;
    }

    const msg = buildSafeEscalationMessage();
    const pushResult = await this.careAlertsService.dispatchAlertPushIdempotent({
      alertId: input.alertId,
      recipientId: input.recipientId,
      recipientPhone: actor.phone,
      recipientRoles: actor.roles,
      title: msg.title,
      safeBody: msg.body,
    });

    return { ...queued, pushResult };
  }
}
