import { Injectable, Logger } from '@nestjs/common';
import {
  and,
  eq,
  inAppNotifications,
  notificationDeliveries,
  notificationPreferences,
} from '@g-health/database';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

export const NOTIFICATION_CATEGORIES = [
  'appointments',
  'guardian',
  'pharmacy',
  'vault',
  'jiva',
  'account',
  'care_alerts',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const MAX_DELIVERY_ATTEMPTS = 4;
// Backoff schedule (minutes): attempt 1 -> immediate (0), 2 -> +2m, 3 -> +10m, 4 -> +30m, >=4 -> terminal failed
export const RETRY_BACKOFF_MINUTES = [0, 2, 10, 30] as const;

export type SafeDeliveryErrorCode =
  | 'INVALID_TOKEN'
  | 'TIMEOUT_AMBIGUOUS'
  | 'NETWORK_ERROR'
  | 'UPSTREAM_5XX'
  | 'UNKNOWN_ERROR';

export function computeNextRetryAt(attemptCount: number, now = new Date()): Date | null {
  if (attemptCount >= MAX_DELIVERY_ATTEMPTS) return null;
  const delayMinutes = RETRY_BACKOFF_MINUTES[Math.max(0, attemptCount)] ?? 30;
  return new Date(now.getTime() + delayMinutes * 60_000);
}

export function classifyDeliveryError(err: unknown): SafeDeliveryErrorCode {
  if (!err || typeof err !== 'object') return 'UNKNOWN_ERROR';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  const code = 'code' in err ? String((err as { code?: unknown }).code).toLowerCase() : '';
  if (msg.includes('invalid token') || msg.includes('unregistered') || code.includes('registration-token-not-registered')) {
    return 'INVALID_TOKEN';
  }
  if (msg.includes('timeout') || msg.includes('timed out') || code === 'etimedout' || code === 'econnaborted') {
    return 'TIMEOUT_AMBIGUOUS';
  }
  if (code === 'econnrefused' || code === 'enotfound' || msg.includes('network')) {
    return 'NETWORK_ERROR';
  }
  if (msg.includes('500') || msg.includes('502') || msg.includes('503') || msg.includes('504')) {
    return 'UPSTREAM_5XX';
  }
  return 'UNKNOWN_ERROR';
}

/**
 * Ambiguous timeouts are NOT retried automatically for push notifications
 * to avoid duplicate alerts when upstream acknowledgement is uncertain.
 */
export function isRetryableDeliveryError(code: SafeDeliveryErrorCode): boolean {
  return code === 'NETWORK_ERROR' || code === 'UPSTREAM_5XX';
}

function parseHhmmToMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function isWithinQuietHours(params: {
  now: Date;
  quietHoursStart: string | null | undefined;
  quietHoursEnd: string | null | undefined;
  timezone: string;
  category: NotificationCategory;
}): boolean {
  // Urgent care alerts are NEVER suppressed by quiet hours.
  if (params.category === 'care_alerts') return false;
  const startMin = parseHhmmToMinutes(params.quietHoursStart);
  const endMin = parseHhmmToMinutes(params.quietHoursEnd);
  if (startMin === null || endMin === null || startMin === endMin) return false;

  let currentMin: number;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: params.timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(params.now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    currentMin = hour * 60 + minute;
  } catch {
    return false;
  }

  if (startMin < endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight quiet window (e.g. 22:00 -> 07:00)
  return currentMin >= startMin || currentMin < endMin;
}

export interface EnqueueInAppInput {
  recipientId: string;
  eventId?: string;
  category: NotificationCategory;
  title: string;
  safeBody: string;
  resourceType?: string;
  resourceId?: string;
  deepLink?: string;
}

/**
 * Transaction-safe, RLS-scoped notification outbox service for Tier 1 (FCM metadata)
 * and Tier 3 (In-App Notification Centre). Completely decoupled from Tier 2 offline
 * native medicine alarms. Zero PHI is logged.
 */
@Injectable()
export class NotificationOutboxService {
  private readonly logger = new Logger(NotificationOutboxService.name);

  constructor(private readonly dbService: DatabaseService) {}

  async enqueueInAppNotification(
    actor: AuthenticatedUser,
    input: EnqueueInAppInput,
    now = new Date(),
  ): Promise<{ created: boolean; duplicate: boolean; suppressed: boolean; id: string | null }> {
    return this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        const [prefs] = await tx
          .select()
          .from(notificationPreferences)
          .where(eq(notificationPreferences.userId, input.recipientId))
          .limit(1);

        if (prefs) {
          const categoryEnabled =
            input.category === 'appointments'
              ? prefs.appointmentsEnabled
              : input.category === 'guardian'
                ? prefs.guardianEnabled
                : input.category === 'pharmacy'
                  ? prefs.pharmacyEnabled
                  : input.category === 'vault'
                    ? prefs.vaultEnabled
                    : input.category === 'jiva'
                      ? prefs.jivaEnabled
                      : input.category === 'account'
                        ? prefs.accountEnabled
                        : prefs.careAlertsEnabled;

          if (!prefs.inAppEnabled || !categoryEnabled) {
            return { created: false, duplicate: false, suppressed: true, id: null };
          }

          if (
            isWithinQuietHours({
              now,
              quietHoursStart: prefs.quietHoursStart,
              quietHoursEnd: prefs.quietHoursEnd,
              timezone: prefs.timezone,
              category: input.category,
            })
          ) {
            return { created: false, duplicate: false, suppressed: true, id: null };
          }
        }

        const isWorkerOnly =
          actor.roles.includes('ESCALATION_WORKER') && !actor.roles.includes('ADMIN');

        if (input.eventId && !isWorkerOnly) {
          const [existing] = await tx
            .select({ id: inAppNotifications.id })
            .from(inAppNotifications)
            .where(
              and(
                eq(inAppNotifications.recipientId, input.recipientId),
                eq(inAppNotifications.eventId, input.eventId),
              ),
            )
            .limit(1);
          if (existing) {
            return { created: false, duplicate: true, suppressed: false, id: existing.id };
          }
        }

        if (isWorkerOnly) {
          // INSERT-only RLS policy: never use RETURNING (PostgreSQL enforces SELECT RLS on RETURNING).
          const res = await tx
            .insert(inAppNotifications)
            .values({
              recipientId: input.recipientId,
              eventId: input.eventId ?? null,
              category: input.category,
              title: input.title.slice(0, 120),
              safeBody: input.safeBody.slice(0, 300),
              resourceType: input.resourceType ?? null,
              resourceId: input.resourceId ?? null,
              deepLink: input.deepLink ?? null,
            })
            .onConflictDoNothing();
          const created = (res as { rowCount?: number | null }).rowCount === 1;
          return { created, duplicate: !created, suppressed: false, id: null };
        }

        const inserted = await tx
          .insert(inAppNotifications)
          .values({
            recipientId: input.recipientId,
            eventId: input.eventId ?? null,
            category: input.category,
            title: input.title.slice(0, 120),
            safeBody: input.safeBody.slice(0, 300),
            resourceType: input.resourceType ?? null,
            resourceId: input.resourceId ?? null,
            deepLink: input.deepLink ?? null,
          })
          .onConflictDoNothing()
          .returning({ id: inAppNotifications.id });

        if (inserted.length === 0) {
          return { created: false, duplicate: true, suppressed: false, id: null };
        }
        return { created: true, duplicate: false, suppressed: false, id: inserted[0]?.id ?? null };
      },
    );
  }

  async recordDeliveryOutcome(
    actor: AuthenticatedUser,
    input: {
      deliveryId: string;
      recipientId: string;
      currentAttemptCount: number;
      succeeded: boolean;
      errorCode?: SafeDeliveryErrorCode;
      now?: Date;
    },
  ): Promise<{
    deliveryStatus: 'sent' | 'queued' | 'failed';
    attemptCount: number;
    nextRetryAt: Date | null;
  }> {
    const now = input.now ?? new Date();
    const nextAttempt = input.currentAttemptCount + 1;

    let deliveryStatus: 'sent' | 'queued' | 'failed';
    let nextRetryAt: Date | null = null;
    let lastErrorCode: SafeDeliveryErrorCode | null = null;

    if (input.succeeded) {
      deliveryStatus = 'sent';
    } else {
      lastErrorCode = input.errorCode ?? 'UNKNOWN_ERROR';
      if (isRetryableDeliveryError(lastErrorCode) && nextAttempt < MAX_DELIVERY_ATTEMPTS) {
        deliveryStatus = 'queued';
        nextRetryAt = computeNextRetryAt(nextAttempt, now);
      } else {
        deliveryStatus = 'failed';
      }
      this.logger.warn(
        `Notification delivery failed (attempt=${nextAttempt}, errorCode=${lastErrorCode}, terminal=${deliveryStatus === 'failed'})`,
      );
    }

    await this.dbService.withRls(
      { userId: actor.id, userPhone: actor.phone, roles: actor.roles, partnerIds: [] },
      async (tx) => {
        await tx
          .update(notificationDeliveries)
          .set({
            deliveryStatus,
            attemptCount: nextAttempt,
            attemptedAt: now,
            deliveredAt: input.succeeded ? now : null,
            nextRetryAt,
            lastErrorCode,
            updatedAt: now,
          })
          .where(
            and(
              eq(notificationDeliveries.id, input.deliveryId),
              eq(notificationDeliveries.recipientId, input.recipientId),
            ),
          );
      },
    );

    return { deliveryStatus, attemptCount: nextAttempt, nextRetryAt };
  }
}
