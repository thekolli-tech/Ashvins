import fs from 'node:fs';
import path from 'node:path';
import { getTableName } from 'drizzle-orm';
import {
  M45_NOTIFICATION_TABLE_NAMES,
  PHASE1_TABLE_NAMES,
  appDevices,
  appointments,
  auditEvents,
  careAlerts,
  careNotes,
  consentEvents,
  consentGrants,
  dailyCheckins,
  guardianLinks,
  healthDocuments,
  inAppNotifications,
  medicinePlans,
  notificationDeliveries,
  notificationPreferences,
  partnerMembers,
  partners,
  patientProfiles,
  refillRequests,
  reminderOccurrences,
  stockRecords,
  supportTickets,
  userRoles,
  users,
} from './schema/index';
import {
  appointmentRangeSchema,
  healthDocumentMetaSchema,
  medicinePlanDateRangeSchema,
  rlsSessionContextSchema,
} from './validation';

const SCHEMA_TABLES = [
  users,
  userRoles,
  patientProfiles,
  guardianLinks,
  partners,
  partnerMembers,
  medicinePlans,
  refillRequests,
  stockRecords,
  appointments,
  healthDocuments,
  careAlerts,
  consentGrants,
  consentEvents,
  reminderOccurrences,
  notificationDeliveries,
  careNotes,
  dailyCheckins,
  supportTickets,
  auditEvents,
  appDevices,
];

describe('@g-health/database schema & SQL migration integrity', () => {
  const pkgRoot = path.resolve(__dirname, '..');
  const schemaSql = fs.readFileSync(
    path.join(pkgRoot, 'migrations', '0000_phase1_schema.sql'),
    'utf8',
  );
  const rlsSql = fs.readFileSync(
    path.join(pkgRoot, 'migrations', '0001_roles_and_rls.sql'),
    'utf8',
  );
  const rolesSql = fs.readFileSync(path.join(pkgRoot, 'sql', 'roles_setup.sql'), 'utf8');

  it('defines all 21 canonical Phase 1 tables', () => {
    const names = SCHEMA_TABLES.map((t) => getTableName(t)).sort();
    expect(names).toEqual([...PHASE1_TABLE_NAMES].sort());
    expect(names).toHaveLength(21);
  });

  it('enforces key constraints in generated SQL migration', () => {
    expect(schemaSql).toContain('guardian_links_active_uq');
    expect(schemaSql).toContain('reminder_occurrences_idempotency_uq');
    expect(schemaSql).toContain('appointments_date_range_chk');
    expect(schemaSql).toContain('medicine_plans_date_range_chk');
    expect(schemaSql).toContain('health_documents_file_size_chk');
    expect(schemaSql).not.toMatch(/ON DELETE cascade/i);
  });

  it('enables and forces RLS on all sensitive tables and locks audit tables', () => {
    const rlsTables = [
      'patient_profiles',
      'guardian_links',
      'medicine_plans',
      'refill_requests',
      'stock_records',
      'appointments',
      'health_documents',
      'care_alerts',
      'consent_grants',
      'consent_events',
      'reminder_occurrences',
      'notification_deliveries',
      'care_notes',
      'daily_checkins',
      'support_tickets',
      'audit_events',
      'app_devices',
    ];
    for (const table of rlsTables) {
      expect(rlsSql).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
      expect(rlsSql).toContain(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`);
    }
    expect(rlsSql).toContain('trg_audit_events_immutable');
    expect(rlsSql).toContain('trg_consent_events_immutable');
  });

  it('defines least-privilege database roles without BYPASSRLS', () => {
    expect(rolesSql).toContain('ghealth_migrator');
    expect(rolesSql).toContain('ghealth_app');
    expect(rolesSql).toContain('ghealth_audit_reader');
    expect(rolesSql).toContain('NOBYPASSRLS');
    expect(rolesSql).toContain('REVOKE UPDATE, DELETE, TRUNCATE ON audit_events FROM ghealth_app;');
  });

  it('validates appointment and medicine-plan date ranges via Zod', () => {
    expect(
      appointmentRangeSchema.safeParse({
        scheduledStart: '2026-12-28T05:00:00Z',
        scheduledEnd: '2026-12-28T04:00:00Z',
      }).success,
    ).toBe(false);

    expect(
      appointmentRangeSchema.safeParse({
        scheduledStart: '2026-12-28T05:00:00Z',
        scheduledEnd: '2026-12-28T05:30:00Z',
      }).success,
    ).toBe(true);

    expect(
      medicinePlanDateRangeSchema.safeParse({
        startDate: '2026-12-10',
        endDate: '2026-12-01',
      }).success,
    ).toBe(false);

    expect(
      healthDocumentMetaSchema.safeParse({
        fileSize: -1,
        checksumSha256: 'a'.repeat(64),
        mimeType: 'application/pdf',
      }).success,
    ).toBe(false);

    expect(
      rlsSessionContextSchema.safeParse({
        userId: '10000000-0000-4000-8000-000000000001',
        roles: ['PATIENT'],
      }).success,
    ).toBe(true);
  });

  it('validates additive M4.5 notification foundation migration (0003) and strict RLS', () => {
    const m45Sql = fs.readFileSync(
      path.join(pkgRoot, 'migrations', '0003_m4_5_notifications_foundation.sql'),
      'utf8',
    );
    expect([getTableName(inAppNotifications), getTableName(notificationPreferences)].sort()).toEqual(
      [...M45_NOTIFICATION_TABLE_NAMES].sort(),
    );

    // Strictly additive: no destructive DDL or cascading deletes.
    expect(m45Sql).not.toMatch(/\bDROP TABLE\b/i);
    expect(m45Sql).not.toMatch(/\bTRUNCATE\b/i);
    expect(m45Sql).not.toMatch(/ON DELETE cascade/i);

    // Duplicate prevention & retry safety constraints.
    expect(m45Sql).toContain('notification_deliveries_alert_recipient_channel_uq');
    expect(m45Sql).toContain('notification_deliveries_attempt_count_chk');
    expect(m45Sql).toContain('in_app_notifications_recipient_event_uq');
    expect(m45Sql).toContain('in_app_notifications_category_chk');

    // Strict recipient-only RLS forced on new tables + update policy on deliveries.
    for (const table of ['in_app_notifications', 'notification_preferences']) {
      expect(m45Sql).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
      expect(m45Sql).toContain(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`);
    }
    expect(m45Sql).toContain('CREATE POLICY notification_deliveries_update ON notification_deliveries');
    expect(m45Sql).toContain('recipient_id = app_current_user_id()');
    expect(m45Sql).toContain('user_id = app_current_user_id()');
  });

  it('validates least-privilege ESCALATION_WORKER migration (0004) scopes strictly without ADMIN or PHI reads', () => {
    const workerSql = fs.readFileSync(
      path.join(pkgRoot, 'migrations', '0004_escalation_worker_role.sql'),
      'utf8',
    );
    expect(workerSql).not.toMatch(/\bDROP TABLE\b/i);
    expect(workerSql).not.toMatch(/\bTRUNCATE\b/i);
    expect(workerSql).not.toMatch(/ON DELETE cascade/i);
    expect(workerSql).toContain("app_has_role('ESCALATION_WORKER')");
    expect(workerSql).toContain('care_alerts_worker_select');
    expect(workerSql).toContain('notification_deliveries_worker_select');
    expect(workerSql).toContain('notification_deliveries_worker_insert');
    expect(workerSql).toContain('notification_deliveries_worker_update');
    expect(workerSql).toContain('in_app_notifications_worker_insert');
    // Must NEVER grant worker SELECT on in_app_notifications or any medical/profile tables.
    expect(workerSql).not.toContain('in_app_notifications_worker_select');
    expect(workerSql).not.toContain('CREATE POLICY patient_profiles_worker');
    expect(workerSql).not.toContain('CREATE POLICY health_documents_worker');
    expect(workerSql).not.toContain('CREATE POLICY medicine_plans_worker');
    expect(workerSql).not.toContain('CREATE POLICY appointments_worker');
  });

  it('validates migration 0005 provisions single non-login ESCALATION_WORKER identity only', () => {
    const provSql = fs.readFileSync(
      path.join(pkgRoot, 'migrations', '0005_provision_escalation_worker_identity.sql'),
      'utf8',
    );
    expect(provSql).not.toMatch(/\bDROP TABLE\b/i);
    expect(provSql).not.toMatch(/\bTRUNCATE\b/i);
    expect(provSql).toContain("'internal-escalation-worker'");
    expect(provSql).toContain("'system-escalation-worker'");
    expect(provSql).toContain("SELECT id, 'ESCALATION_WORKER', 'active'");
    expect(provSql).not.toContain("SELECT id, 'ADMIN', 'active'");
  });
});
