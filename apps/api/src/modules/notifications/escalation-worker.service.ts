import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  and,
  careAlerts,
  eq,
  isNull,
  lte,
  notificationDeliveries,
  or,
  sql,
} from '@g-health/database';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CareAlertsService } from '../care-alerts/care-alerts.service';
import { DatabaseService } from '../database/database.service';
import { EscalationService } from './escalation.service';
import {
  classifyDeliveryError,
  computeNextRetryAt,
  isRetryableDeliveryError,
  MAX_DELIVERY_ATTEMPTS,
  NotificationOutboxService,
} from './notification-outbox.service';
import { buildSafeCategoryPushPayload } from './notification-payload';

export interface QueuedDeliveryRow {
  id: string;
  alertId: string;
  recipientId: string;
  channel: string;
  attemptCount: number;
  eventId: string | null;
}

export interface DeliveryWorkerBatchSummary {
  claimed: number;
  sent: number;
  retried: number;
  failed: number;
  skipped: number;
  invalidTokens: number;
}

export interface DiscoveredAlertCandidate {
  alertId: string;
  patientId: string;
  alertType: string;
  createdBy: string;
  createdAt: Date;
}

export interface ConnectedSweepSummary {
  discoveredAlerts: number;
  queuedDeliveries: number;
  duplicateDeliveries: number;
  inAppCreated: number;
  inAppDuplicates: number;
  inAppSuppressed: number;
  alertErrors: number;
  delivery: DeliveryWorkerBatchSummary;
}

/**
 * Tenant-safe, DB-backed escalation candidate discovery and outbox delivery worker.
 *
 * Delivery guarantees & honesty note:
 * - FCM does NOT guarantee exactly-once delivery across ambiguous network timeouts.
 * - This worker uses optimistic atomic claiming (delivery_status='queued' AND attempt_count=N)
 *   to prevent concurrent duplicate processing, and marks TIMEOUT_AMBIGUOUS / INVALID_TOKEN
 *   as terminal failures instead of blindly re-sending.
 * - Completely decoupled from Tier 2 offline native Android medicine alarms.
 * - Zero PHI is written to logs.
 */
@Injectable()
export class EscalationWorkerService {
  private readonly logger = new Logger(EscalationWorkerService.name);

  constructor(
    private readonly dbService: DatabaseService,
    @Optional() private readonly careAlertsService?: CareAlertsService,
    @Optional() private readonly escalationService?: EscalationService,
    @Optional() private readonly outboxService?: NotificationOutboxService,
  ) {}

  /**
   * Discovers eligible, unresolved care alerts strictly within the caller's RLS scope.
   * Requires DB migration 0003 before full outbox processing is enabled in production.
   */
  async discoverEligibleCareAlerts(
    actor: AuthenticatedUser,
    limit = 50,
  ): Promise<DiscoveredAlertCandidate[]> {
    const safeLimit = Math.min(Math.max(1, limit), 100);
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        return tx
          .select({
            alertId: careAlerts.id,
            patientId: careAlerts.patientId,
            alertType: careAlerts.alertType,
            createdBy: careAlerts.createdBy,
            createdAt: careAlerts.createdAt,
          })
          .from(careAlerts)
          .where(eq(careAlerts.status, 'scheduled'))
          .limit(safeLimit);
      },
    );
  }

  /**
   * End-to-end connected escalation pipeline:
   * 1. Discover eligible scheduled care alerts under RLS (excludes cancelled/resolved).
   * 2. Ensure idempotent queued delivery records via EscalationService.
   * 3. Enqueue corresponding idempotent Tier 3 in-app notifications via NotificationOutboxService.
   * 4. Atomically claim and dispatch due push deliveries via processDuePushDeliveries().
   * Returns aggregate non-PHI metrics only.
   */
  async runConnectedSweep(
    actor: AuthenticatedUser,
    now = new Date(),
    limit = 25,
  ): Promise<ConnectedSweepSummary> {
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const alerts = await this.discoverEligibleCareAlerts(actor, safeLimit);

    let queuedDeliveries = 0;
    let duplicateDeliveries = 0;
    let inAppCreated = 0;
    let inAppDuplicates = 0;
    let inAppSuppressed = 0;
    let alertErrors = 0;

    for (const alert of alerts) {
      try {
        if (this.escalationService) {
          const escRes = await this.escalationService.recordEscalationDelivery(actor, {
            patientId: alert.patientId,
            alertId: alert.alertId,
            recipientId: alert.createdBy,
            channel: 'push',
          });
          if (escRes.duplicate) duplicateDeliveries += 1;
          else if (escRes.delivered) queuedDeliveries += 1;
        }

        if (this.outboxService) {
          const payload = buildSafeCategoryPushPayload({
            category: 'care_alerts',
            resourceType: 'care_alert',
            resourceId: alert.alertId,
            eventId: `care_alert:${alert.alertId}`,
          });
          const inAppRes = await this.outboxService.enqueueInAppNotification(
            actor,
            {
              recipientId: alert.createdBy,
              eventId: `care_alert:${alert.alertId}`,
              category: 'care_alerts',
              title: payload.title,
              safeBody: payload.body,
              resourceType: 'care_alert',
              resourceId: alert.alertId,
              deepLink: payload.data.deepLink,
            },
            now,
          );
          if (inAppRes.duplicate) inAppDuplicates += 1;
          else if (inAppRes.suppressed) inAppSuppressed += 1;
          else if (inAppRes.created) inAppCreated += 1;
        }
      } catch (err: unknown) {
        alertErrors += 1;
        const name = err instanceof Error ? err.name : 'UnknownError';
        this.logger.warn(`Connected sweep alert error (error=${name})`);
      }
    }

    const delivery = await this.processDuePushDeliveries(actor, now, safeLimit);
    return {
      discoveredAlerts: alerts.length,
      queuedDeliveries,
      duplicateDeliveries,
      inAppCreated,
      inAppDuplicates,
      inAppSuppressed,
      alertErrors,
      delivery,
    };
  }

  /**
   * Processes due queued push deliveries for the authorized RLS context using optimistic
   * atomic claiming to prevent concurrent duplicate execution.
   */
  async processDuePushDeliveries(
    actor: AuthenticatedUser,
    now = new Date(),
    limit = 25,
  ): Promise<DeliveryWorkerBatchSummary> {
    const summary: DeliveryWorkerBatchSummary = {
      claimed: 0,
      sent: 0,
      retried: 0,
      failed: 0,
      skipped: 0,
      invalidTokens: 0,
    };

    if (!this.careAlertsService) {
      return summary;
    }

    const safeLimit = Math.min(Math.max(1, limit), 100);

    const candidates: QueuedDeliveryRow[] = await this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        return tx
          .select({
            id: notificationDeliveries.id,
            alertId: notificationDeliveries.alertId,
            recipientId: notificationDeliveries.recipientId,
            channel: notificationDeliveries.channel,
            attemptCount: notificationDeliveries.attemptCount,
            eventId: notificationDeliveries.eventId,
          })
          .from(notificationDeliveries)
          .where(
            and(
              eq(notificationDeliveries.channel, 'push'),
              eq(notificationDeliveries.deliveryStatus, 'queued'),
              sql`${notificationDeliveries.attemptCount} < ${MAX_DELIVERY_ATTEMPTS}`,
              or(
                isNull(notificationDeliveries.nextRetryAt),
                lte(notificationDeliveries.nextRetryAt, now),
              ),
            ),
          )
          .limit(safeLimit);
      },
    );

    for (const row of candidates) {
      const nextAttempt = row.attemptCount + 1;

      // Optimistic atomic claim: only one concurrent worker can advance attempt_count.
      const claimed = await this.dbService.withRls(
        { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
        async (tx) => {
          const updated = await tx
            .update(notificationDeliveries)
            .set({ attemptCount: nextAttempt, attemptedAt: now, updatedAt: now })
            .where(
              and(
                eq(notificationDeliveries.id, row.id),
                eq(notificationDeliveries.deliveryStatus, 'queued'),
                eq(notificationDeliveries.attemptCount, row.attemptCount),
              ),
            )
            .returning({ id: notificationDeliveries.id });
          return updated.length > 0;
        },
      );

      if (!claimed) {
        summary.skipped += 1;
        continue;
      }
      summary.claimed += 1;

      try {
        const payload = buildSafeCategoryPushPayload({
          category: 'care_alerts',
          resourceType: 'care_alert',
          resourceId: row.alertId,
          eventId: row.eventId ?? undefined,
        });

        const pushRes = await this.careAlertsService.dispatchAlertPushIdempotent({
          alertId: row.alertId,
          recipientId: row.recipientId,
          recipientPhone: actor.phone,
          recipientRoles: actor.roles,
          title: payload.title,
          safeBody: payload.body,
        });

        summary.invalidTokens += pushRes.invalidatedDevices;

        if (pushRes.status === 'sent' || pushRes.status === 'suppressed_duplicate') {
          summary.sent += 1;
        } else if (pushRes.status === 'no_active_device') {
          summary.skipped += 1;
        } else {
          // Definite push failure: retry up to MAX_DELIVERY_ATTEMPTS with bounded backoff.
          const canRetry = nextAttempt < MAX_DELIVERY_ATTEMPTS;
          const nextRetryAt = canRetry ? computeNextRetryAt(nextAttempt, now) : null;
          await this.dbService.withRls(
            { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
            async (tx) => {
              await tx
                .update(notificationDeliveries)
                .set({
                  deliveryStatus: canRetry ? 'queued' : 'failed',
                  nextRetryAt,
                  lastErrorCode: 'UPSTREAM_5XX',
                  updatedAt: now,
                })
                .where(eq(notificationDeliveries.id, row.id));
            },
          );
          if (canRetry) {
            summary.retried += 1;
          } else {
            summary.failed += 1;
          }
        }
      } catch (err: unknown) {
        const errorCode = classifyDeliveryError(err);
        const canRetry =
          isRetryableDeliveryError(errorCode) && nextAttempt < MAX_DELIVERY_ATTEMPTS;
        const nextRetryAt = canRetry ? computeNextRetryAt(nextAttempt, now) : null;

        await this.dbService.withRls(
          { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
          async (tx) => {
            await tx
              .update(notificationDeliveries)
              .set({
                deliveryStatus: canRetry ? 'queued' : 'failed',
                nextRetryAt,
                lastErrorCode: errorCode,
                updatedAt: now,
              })
              .where(eq(notificationDeliveries.id, row.id));
          },
        );

        if (canRetry) {
          summary.retried += 1;
        } else {
          summary.failed += 1;
        }
        this.logger.warn(
          `Worker delivery failed (attempt=${nextAttempt}, errorCode=${errorCode}, terminal=${!canRetry})`,
        );
      }
    }

    return summary;
  }
}
