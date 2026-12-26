import { sql } from 'drizzle-orm';
import {
  check,
  index,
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
    attemptedAt: timestamp('attempted_at', { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (t) => [
    index('notification_deliveries_alert_recipient_idx').on(t.alertId, t.recipientId),
    check(
      'notification_deliveries_channel_chk',
      sql`${t.channel} IN ('local_alarm', 'push', 'in_app', 'sms', 'whatsapp')`,
    ),
    check(
      'notification_deliveries_status_chk',
      sql`${t.deliveryStatus} IN ('queued', 'sent', 'delivered', 'failed', 'suppressed')`,
    ),
  ],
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
