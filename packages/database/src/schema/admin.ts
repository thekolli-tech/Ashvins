import { sql } from 'drizzle-orm';
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { patientProfiles, users } from './identity';

/**
 * 19. support_tickets — support workflow without granting automatic health-record access.
 */
export const supportTickets = pgTable(
  'support_tickets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id').references(() => patientProfiles.id, { onDelete: 'restrict' }),
    category: varchar('category', { length: 60 }).notNull(),
    description: text('description').notNull(),
    status: varchar('status', { length: 30 }).notNull().default('open'),
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('support_tickets_status_idx').on(t.status, t.createdAt),
    index('support_tickets_assigned_idx').on(t.assignedTo),
    check(
      'support_tickets_status_chk',
      sql`${t.status} IN ('open', 'in_progress', 'waiting_user', 'resolved', 'closed')`,
    ),
  ],
);

/**
 * 20. audit_events — APPEND-ONLY security & privacy audit ledger.
 * Enforced by PostgreSQL privileges AND BEFORE UPDATE/DELETE trigger.
 * Protected operations MUST fail closed if writing an audit event fails.
 */
export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id').references(() => patientProfiles.id, { onDelete: 'restrict' }),
    action: varchar('action', { length: 80 }).notNull(),
    resourceType: varchar('resource_type', { length: 60 }).notNull(),
    resourceId: uuid('resource_id'),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull().defaultNow(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [
    index('audit_events_patient_ts_idx').on(t.patientId, t.timestamp),
    index('audit_events_actor_ts_idx').on(t.actorId, t.timestamp),
    index('audit_events_resource_idx').on(t.resourceType, t.resourceId),
  ],
);

/**
 * 21. app_devices — registered mobile devices & FCM push tokens.
 */
export const appDevices = pgTable(
  'app_devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    deviceId: varchar('device_id', { length: 128 }).notNull(),
    platform: varchar('platform', { length: 20 }).notNull(),
    deviceName: varchar('device_name', { length: 120 }),
    appVersion: varchar('app_version', { length: 40 }),
    pushToken: text('push_token'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('app_devices_user_device_uq').on(t.userId, t.deviceId),
    check('app_devices_platform_chk', sql`${t.platform} IN ('android', 'ios', 'web')`),
  ],
);
