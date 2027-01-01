import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { careAlerts } from './care';
import { patientProfiles, users } from './identity';

/**
 * 15. reminder_occurrences — per-instance reminder tracking with idempotency_key.
 */
export const reminderOccurrences = pgTable(
  'reminder_occurrences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    alertId: uuid('alert_id')
      .notNull()
      .references(() => careAlerts.id, { onDelete: 'restrict' }),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    localTimezone: varchar('local_timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    occurrenceStatus: varchar('occurrence_status', { length: 30 }).notNull().default('pending'),
    actionAt: timestamp('action_at', { withTimezone: true }),
    actionBy: uuid('action_by').references(() => users.id, { onDelete: 'restrict' }),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
  },
  (t) => [
    uniqueIndex('reminder_occurrences_idempotency_uq').on(t.idempotencyKey),
    index('reminder_occurrences_alert_scheduled_idx').on(t.alertId, t.scheduledAt),
    check(
      'reminder_occurrences_status_chk',
      sql`${t.occurrenceStatus} IN ('pending', 'taken', 'skipped', 'later', 'missed')`,
    ),
  ],
);

/**
 * 16. notification_deliveries — tracks push/SMS/in-app delivery state per recipient.
 */
export const notificationDeliveries = pgTable(
  'notification_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    alertId: uuid('alert_id')
      .notNull()
      .references(() => careAlerts.id, { onDelete: 'restrict' }),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    channel: varchar('channel', { length: 30 }).notNull(),
    deliveryStatus: varchar('delivery_status', { length: 30 }).notNull().default('queued'),
    eventId: varchar('event_id', { length: 128 }),
    attemptCount: integer('attempt_count').notNull().default(0),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    lastErrorCode: varchar('last_error_code', { length: 64 }),
    queuedAt: timestamp('queued_at', { withTimezone: true }).notNull().defaultNow(),
    attemptedAt: timestamp('attempted_at', { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('notification_deliveries_alert_recipient_channel_uq').on(
      t.alertId,
      t.recipientId,
      t.channel,
    ),
    index('notification_deliveries_alert_recipient_idx').on(t.alertId, t.recipientId),
    index('notification_deliveries_retry_idx').on(t.deliveryStatus, t.nextRetryAt),
    check(
      'notification_deliveries_channel_chk',
      sql`${t.channel} IN ('local_alarm', 'push', 'in_app', 'sms', 'whatsapp')`,
    ),
    check(
      'notification_deliveries_status_chk',
      sql`${t.deliveryStatus} IN ('queued', 'sent', 'delivered', 'failed', 'suppressed')`,
    ),
    check('notification_deliveries_attempt_count_chk', sql`${t.attemptCount} >= 0`),
  ],
);

/**
 * 22. in_app_notifications — Tier 3 persistent recipient-scoped notification inbox.
 * Contains ONLY generic preview-safe text (zero PHI / medicine names / dosages).
 */
export const inAppNotifications = pgTable(
  'in_app_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    eventId: varchar('event_id', { length: 128 }),
    category: varchar('category', { length: 32 }).notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    safeBody: varchar('safe_body', { length: 300 }).notNull(),
    resourceType: varchar('resource_type', { length: 64 }),
    resourceId: varchar('resource_id', { length: 128 }),
    deepLink: varchar('deep_link', { length: 255 }),
    readAt: timestamp('read_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('in_app_notifications_recipient_created_idx').on(t.recipientId, t.createdAt),
    index('in_app_notifications_recipient_unread_idx').on(t.recipientId, t.readAt),
    check(
      'in_app_notifications_category_chk',
      sql`${t.category} IN ('appointments', 'guardian', 'pharmacy', 'vault', 'jiva', 'account', 'care_alerts')`,
    ),
  ],
);

/**
 * 23. notification_preferences — per-user category, channel, and quiet-hours settings.
 * Offline medicine alarms (Tier 2) are never suppressed by quiet hours.
 */
export const notificationPreferences = pgTable(
  'notification_preferences',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'restrict' }),
    appointmentsEnabled: boolean('appointments_enabled').notNull().default(true),
    guardianEnabled: boolean('guardian_enabled').notNull().default(true),
    pharmacyEnabled: boolean('pharmacy_enabled').notNull().default(true),
    vaultEnabled: boolean('vault_enabled').notNull().default(true),
    jivaEnabled: boolean('jiva_enabled').notNull().default(true),
    accountEnabled: boolean('account_enabled').notNull().default(true),
    careAlertsEnabled: boolean('care_alerts_enabled').notNull().default(true),
    pushEnabled: boolean('push_enabled').notNull().default(true),
    inAppEnabled: boolean('in_app_enabled').notNull().default(true),
    quietHoursStart: varchar('quiet_hours_start', { length: 5 }),
    quietHoursEnd: varchar('quiet_hours_end', { length: 5 }),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
);

/**
 * 17. care_notes — family/caregiver coordination notes with clear author & visibility.
 */
export const careNotes = pgTable(
  'care_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    note: text('note').notNull(),
    visibility: varchar('visibility', { length: 30 }).notNull().default('care_team'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('care_notes_patient_created_idx').on(t.patientId, t.createdAt),
    check('care_notes_visibility_chk', sql`${t.visibility} IN ('private', 'guardians', 'care_team')`),
  ],
);

/**
 * 18. daily_checkins — senior daily check-in tracking for configurable guardian escalation.
 */
export const dailyCheckins = pgTable(
  'daily_checkins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    status: varchar('status', { length: 30 }).notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('daily_checkins_patient_scheduled_idx').on(t.patientId, t.scheduledAt),
    check('daily_checkins_status_chk', sql`${t.status} IN ('pending', 'completed', 'missed')`),
  ],
);
