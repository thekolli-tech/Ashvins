import { sql } from 'drizzle-orm';
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { patientProfiles, users } from './identity';

/**
 * 13. consent_grants — mandatory purpose-specific and resource-specific permission ledger.
 */
export const consentGrants = pgTable(
  'consent_grants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    grantorUserId: uuid('grantor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    granteeUserId: uuid('grantee_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    resourceType: varchar('resource_type', { length: 50 }).notNull(),
    resourceId: uuid('resource_id'),
    permission: varchar('permission', { length: 50 }).notNull(),
    purpose: text('purpose').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revocationReason: text('revocation_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('consent_grants_lookup_idx').on(
      t.patientId,
      t.granteeUserId,
      t.permission,
      t.resourceType,
      t.status,
    ),
    check(
      'consent_grants_permission_chk',
      sql`${t.permission} IN ('VIEW_PROFILE', 'VIEW_MEDICINES', 'MANAGE_REMINDERS', 'VIEW_APPOINTMENTS', 'VIEW_DOCUMENTS', 'UPLOAD_DOCUMENTS', 'VIEW_CARE_STATUS', 'VIEW_EMERGENCY_PROFILE')`,
    ),
    check('consent_grants_status_chk', sql`${t.status} IN ('active', 'revoked', 'expired')`),
    check(
      'consent_grants_expiry_after_grant_chk',
      sql`${t.expiresAt} IS NULL OR ${t.expiresAt} > ${t.grantedAt}`,
    ),
    check(
      'consent_grants_revoked_after_grant_chk',
      sql`${t.revokedAt} IS NULL OR ${t.revokedAt} >= ${t.grantedAt}`,
    ),
  ],
);

/**
 * 14. consent_events — immutable history of consent grant/revoke/expiry actions.
 */
export const consentEvents = pgTable(
  'consent_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consentId: uuid('consent_id')
      .notNull()
      .references(() => consentGrants.id, { onDelete: 'restrict' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    action: varchar('action', { length: 40 }).notNull(),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull().defaultNow(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [
    index('consent_events_consent_ts_idx').on(t.consentId, t.timestamp),
    check(
      'consent_events_action_chk',
      sql`${t.action} IN ('granted', 'revoked', 'expired', 'updated')`,
    ),
  ],
);
