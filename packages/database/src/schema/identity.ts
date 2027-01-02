import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  jsonb,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

/**
 * 1. users — canonical identity table mapped to Firebase Authentication UID.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    firebaseUid: varchar('firebase_uid', { length: 128 }).notNull(),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 32 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_firebase_uid_uq').on(t.firebaseUid),
    uniqueIndex('users_phone_uq').on(t.phone),
    check('users_status_chk', sql`${t.status} IN ('active', 'suspended', 'deactivated')`),
  ],
);

/**
 * 2. user_roles — multi-role assignment per user.
 * Permissions are always evaluated with active patient relationship + consent, not role alone.
 */
export const userRoles = pgTable(
  'user_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    role: varchar('role', { length: 40 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_roles_user_role_uq').on(t.userId, t.role),
    index('user_roles_user_id_idx').on(t.userId),
    check(
      'user_roles_role_chk',
      sql`${t.role} IN ('PATIENT', 'GUARDIAN', 'PHARMACIST', 'DOCTOR', 'CLINIC_STAFF', 'HOSPITAL_STAFF', 'LAB_STAFF', 'ADMIN', 'SUPER_ADMIN', 'SUPPORT_AGENT', 'ESCALATION_WORKER')`,
    ),
    check('user_roles_status_chk', sql`${t.status} IN ('active', 'revoked')`),
  ],
);

/**
 * 3. patient_profiles — patient identity, locale, timezone, emergency & accessibility prefs.
 */
export const patientProfiles = pgTable(
  'patient_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    dateOfBirth: date('date_of_birth'),
    preferredLanguage: varchar('preferred_language', { length: 10 }).notNull().default('en'),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    emergencyContacts: jsonb('emergency_contacts')
      .$type<Array<{ name: string; relationship: string; phone: string }>>()
      .notNull()
      .default([]),
    accessibilityPreferences: jsonb('accessibility_preferences')
      .$type<{ largeText?: boolean; highContrast?: boolean; voiceHints?: boolean }>()
      .notNull()
      .default({}),
    onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('patient_profiles_user_id_uq').on(t.userId),
    check('patient_profiles_lang_chk', sql`${t.preferredLanguage} IN ('en', 'kn', 'te', 'ta', 'hi', 'ml')`),
  ],
);

/**
 * 4. guardian_links — links a guardian user to a patient profile.
 * IMPORTANT: A guardian link alone NEVER grants automatic access to patient records.
 */
export const guardianLinks = pgTable(
  'guardian_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patientProfiles.id, { onDelete: 'restrict' }),
    guardianUserId: uuid('guardian_user_id').references(() => users.id, { onDelete: 'restrict' }),
    guardianPhone: varchar('guardian_phone', { length: 32 }),
    relationship: varchar('relationship', { length: 60 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('invited'),
    invitedAt: timestamp('invited_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('guardian_links_active_uq')
      .on(t.patientId, t.guardianUserId)
      .where(sql`${t.status} IN ('invited', 'active')`),
    uniqueIndex('guardian_links_active_phone_uq')
      .on(t.patientId, t.guardianPhone)
      .where(sql`${t.status} IN ('invited', 'active') AND ${t.guardianPhone} IS NOT NULL`),
    index('guardian_links_patient_id_idx').on(t.patientId),
    index('guardian_links_guardian_user_id_idx').on(t.guardianUserId),
    check('guardian_links_status_chk', sql`${t.status} IN ('invited', 'active', 'revoked', 'declined')`),
    check(
      'guardian_links_accepted_after_invited_chk',
      sql`${t.acceptedAt} IS NULL OR ${t.acceptedAt} >= ${t.invitedAt}`,
    ),
    check(
      'guardian_links_revoked_after_invited_chk',
      sql`${t.revokedAt} IS NULL OR ${t.revokedAt} >= ${t.invitedAt}`,
    ),
  ],
);

/**
 * 5. partners — future pharmacy, clinic, hospital, and diagnostic lab entities.
 */
export const partners = pgTable(
  'partners',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    partnerType: varchar('partner_type', { length: 40 }).notNull(),
    registrationNumber: varchar('registration_number', { length: 128 }).notNull(),
    verificationStatus: varchar('verification_status', { length: 30 }).notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('partners_reg_type_uq').on(t.partnerType, t.registrationNumber),
    check(
      'partners_type_chk',
      sql`${t.partnerType} IN ('pharmacy', 'clinic', 'hospital', 'diagnostic_lab')`,
    ),
    check(
      'partners_verification_chk',
      sql`${t.verificationStatus} IN ('pending', 'verified', 'rejected', 'suspended')`,
    ),
  ],
);

/**
 * 6. partner_members — links users to partner organizations.
 */
export const partnerMembers = pgTable(
  'partner_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    partnerId: uuid('partner_id')
      .notNull()
      .references(() => partners.id, { onDelete: 'restrict' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    partnerRole: varchar('partner_role', { length: 50 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('partner_members_partner_user_uq').on(t.partnerId, t.userId),
    index('partner_members_user_id_idx').on(t.userId),
    check('partner_members_status_chk', sql`${t.status} IN ('active', 'inactive', 'revoked')`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type PatientProfile = typeof patientProfiles.$inferSelect;
export type GuardianLink = typeof guardianLinks.$inferSelect;
export type Partner = typeof partners.$inferSelect;
export type PartnerMember = typeof partnerMembers.$inferSelect;
