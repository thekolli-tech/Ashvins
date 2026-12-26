import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { partners, patientProfiles, users } from './identity';

/**
 * 11. health_documents — Health Vault metadata (files stored privately in Cloudflare R2).
 * Defined before medicine_plans so prescription_id FK can reference it cleanly.
 */
export const healthDocuments = pgTable(
  'health_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    documentType: varchar('document_type', { length: 50 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description'),
    storageKey: text('storage_key').notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    fileSize: bigint('file_size', { mode: 'number' }).notNull(),
    checksumSha256: varchar('checksum_sha256', { length: 64 }).notNull(),
    uploadedBy: uuid('uploaded_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    sourceType: varchar('source_type', { length: 30 }).notNull(),
    providerName: varchar('provider_name', { length: 255 }),
    documentDate: date('document_date'),
    uploadStatus: varchar('upload_status', { length: 30 }).notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('health_documents_storage_key_uq').on(t.storageKey),
    index('health_documents_patient_created_idx').on(t.patientId, t.createdAt),
    index('health_documents_patient_type_idx').on(t.patientId, t.documentType),
    check(
      'health_documents_type_chk',
      sql`${t.documentType} IN ('prescription', 'lab_report', 'scan_report', 'consultation_summary', 'bill', 'insurance')`,
    ),
    check(
      'health_documents_source_chk',
      sql`${t.sourceType} IN ('PROVIDER_ISSUED', 'PATIENT_ENTERED', 'AI_EXPLANATION')`,
    ),
    check('health_documents_file_size_chk', sql`${t.fileSize} >= 0`),
    check('health_documents_checksum_len_chk', sql`char_length(${t.checksumSha256}) = 64`),
    check(
      'health_documents_upload_status_chk',
      sql`${t.uploadStatus} IN ('pending', 'uploaded', 'verified', 'failed', 'quarantined')`,
    ),
  ],
);

/**
 * 7. medicine_plans — prescribed medicines and schedules.
 * schedule stores prescribed timing, never AI-generated dosage.
 */
export const medicinePlans = pgTable(
  'medicine_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    medicineName: varchar('medicine_name', { length: 255 }).notNull(),
    strength: varchar('strength', { length: 100 }),
    dosageForm: varchar('dosage_form', { length: 100 }),
    prescribedDose: varchar('prescribed_dose', { length: 255 }),
    instructions: text('instructions'),
    schedule: jsonb('schedule')
      .$type<{ frequency: 'daily' | 'weekly' | 'custom'; times: string[]; days: number[] }>()
      .notNull(),
    prescriberName: varchar('prescriber_name', { length: 255 }),
    prescriptionId: uuid('prescription_id').references(() => healthDocuments.id, {
      onDelete: 'restrict',
    }),
    sourceType: varchar('source_type', { length: 30 }).notNull(),
    startDate: date('start_date').notNull(),
    endDate: date('end_date'),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('medicine_plans_patient_active_idx').on(t.patientId, t.isActive),
    check(
      'medicine_plans_source_chk',
      sql`${t.sourceType} IN ('PROVIDER_ISSUED', 'PATIENT_ENTERED')`,
    ),
    check(
      'medicine_plans_date_range_chk',
      sql`${t.endDate} IS NULL OR ${t.endDate} >= ${t.startDate}`,
    ),
  ],
);

/**
 * 8. refill_requests — future pharmacy coordination boundary.
 */
export const refillRequests = pgTable(
  'refill_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    medicinePlanId: uuid('medicine_plan_id')
      .notNull()
      .references(() => medicinePlans.id, { onDelete: 'restrict' }),
    pharmacyPartnerId: uuid('pharmacy_partner_id').references(() => partners.id, {
      onDelete: 'restrict',
    }),
    prescriptionId: uuid('prescription_id').references(() => healthDocuments.id, {
      onDelete: 'restrict',
    }),
    status: varchar('status', { length: 30 }).notNull().default('pending'),
    patientNote: text('patient_note'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('refill_requests_patient_status_idx').on(t.patientId, t.status),
    index('refill_requests_pharmacy_status_idx').on(t.pharmacyPartnerId, t.status),
    check(
      'refill_requests_status_chk',
      sql`${t.status} IN ('pending', 'available', 'partially_available', 'unavailable', 'clarification_required', 'confirmed', 'completed', 'cancelled')`,
    ),
  ],
);

/**
 * 9. stock_records — pharmacy availability with mandatory last_updated_at timestamp.
 */
export const stockRecords = pgTable(
  'stock_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id, { onDelete: 'restrict' }),
    medicineName: varchar('medicine_name', { length: 255 }).notNull(),
    strength: varchar('strength', { length: 100 }),
    packSize: varchar('pack_size', { length: 100 }),
    availabilityStatus: varchar('availability_status', { length: 30 }).notNull(),
    quantityBand: varchar('quantity_band', { length: 30 }),
    lastUpdatedAt: timestamp('last_updated_at', { withTimezone: true }).notNull().defaultNow(),
    updatedBy: uuid('updated_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
  },
  (t) => [
    index('stock_records_partner_medicine_idx').on(t.partnerId, t.medicineName),
    check(
      'stock_records_availability_chk',
      sql`${t.availabilityStatus} IN ('in_stock', 'low_stock', 'out_of_stock', 'unknown')`,
    ),
  ],
);

/**
 * 10. appointments — medical appointments, tests, and follow-up visits.
 */
export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    providerPartnerId: uuid('provider_partner_id').references(() => partners.id, {
      onDelete: 'restrict',
    }),
    doctorUserId: uuid('doctor_user_id').references(() => users.id, { onDelete: 'restrict' }),
    appointmentType: varchar('appointment_type', { length: 50 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    scheduledStart: timestamp('scheduled_start', { withTimezone: true }).notNull(),
    scheduledEnd: timestamp('scheduled_end', { withTimezone: true }),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    location: text('location'),
    status: varchar('status', { length: 30 }).notNull().default('scheduled'),
    notes: text('notes'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('appointments_patient_start_idx').on(t.patientId, t.scheduledStart),
    check(
      'appointments_date_range_chk',
      sql`${t.scheduledEnd} IS NULL OR ${t.scheduledEnd} > ${t.scheduledStart}`,
    ),
    check(
      'appointments_status_chk',
      sql`${t.status} IN ('requested', 'scheduled', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'missed')`,
    ),
  ],
);

/**
 * 12. care_alerts — reminders and escalation events.
 * safe_message MUST be lock-screen safe (no medicine names, diagnoses, or report details).
 */
export const careAlerts = pgTable(
  'care_alerts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    alertType: varchar('alert_type', { length: 40 }).notNull(),
    referenceId: uuid('reference_id'),
    title: varchar('title', { length: 255 }).notNull(),
    safeMessage: text('safe_message').notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    status: varchar('status', { length: 30 }).notNull().default('scheduled'),
    priority: varchar('priority', { length: 20 }).notNull().default('normal'),
    escalationEnabled: boolean('escalation_enabled').notNull().default(false),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('care_alerts_patient_scheduled_idx').on(t.patientId, t.scheduledAt),
    check(
      'care_alerts_type_chk',
      sql`${t.alertType} IN ('medicine', 'appointment', 'routine', 'checkin', 'refill', 'custom')`,
    ),
    check(
      'care_alerts_status_chk',
      sql`${t.status} IN ('scheduled', 'sent', 'acknowledged', 'missed', 'cancelled')`,
    ),
    check('care_alerts_priority_chk', sql`${t.priority} IN ('low', 'normal', 'high', 'critical')`),
  ],
);
