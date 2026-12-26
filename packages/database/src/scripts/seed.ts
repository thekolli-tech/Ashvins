import { sql } from 'drizzle-orm';
import pg from 'pg';
import { createDbClient } from '../client';
import {
  appointments,
  auditEvents,
  careAlerts,
  consentEvents,
  consentGrants,
  guardianLinks,
  healthDocuments,
  medicinePlans,
  partners,
  patientProfiles,
  stockRecords,
  userRoles,
  users,
} from '../schema/index';

/**
 * Fictional development-only seed data for G-Health.
 * NEVER run in production and NEVER use real patient data.
 */
async function runSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed script is forbidden in production.');
  }

  const connectionString = process.env.MIGRATION_DATABASE_URL;
  if (!connectionString) {
    throw new Error('MIGRATION_DATABASE_URL is required to run development seeds.');
  }

  const pool = new pg.Pool({ connectionString });
  const db = createDbClient(pool);

  // Stable deterministic UUIDs for idempotent re-seeding in dev
  const ids = {
    patientUser: '10000000-0000-4000-8000-000000000001',
    guardianUser: '10000000-0000-4000-8000-000000000002',
    pharmacistUser: '10000000-0000-4000-8000-000000000003',
    patientProfile: '20000000-0000-4000-8000-000000000001',
    partnerPharmacy: '30000000-0000-4000-8000-000000000001',
    prescriptionDoc: '40000000-0000-4000-8000-000000000001',
    labReportDoc: '40000000-0000-4000-8000-000000000002',
    medicinePlan: '50000000-0000-4000-8000-000000000001',
    appointment: '60000000-0000-4000-8000-000000000001',
    careAlert: '70000000-0000-4000-8000-000000000001',
    consentGrant: '80000000-0000-4000-8000-000000000001',
  };

  try {
    await db.transaction(async (tx) => {
      // FORCE ROW LEVEL SECURITY applies even to ghealth_migrator — set explicit ADMIN seed context
      await tx.execute(sql`SELECT set_config('app.user_id', ${ids.patientUser}, true)`);
      await tx.execute(sql`SELECT set_config('app.user_roles', 'ADMIN', true)`);

      await tx
        .insert(users)
        .values([
          {
            id: ids.patientUser,
            firebaseUid: 'dev-firebase-patient-001',
            fullName: 'Example Senior (Fictional)',
            phone: '+910000000001',
            status: 'active',
          },
          {
            id: ids.guardianUser,
            firebaseUid: 'dev-firebase-guardian-001',
            fullName: 'Example Guardian (Fictional)',
            phone: '+910000000002',
            status: 'active',
          },
          {
            id: ids.pharmacistUser,
            firebaseUid: 'dev-firebase-pharmacist-001',
            fullName: 'Example Pharmacist (Fictional)',
            phone: '+910000000003',
            status: 'active',
          },
        ])
        .onConflictDoNothing();

      await tx
        .insert(userRoles)
        .values([
          { userId: ids.patientUser, role: 'PATIENT', status: 'active' },
          { userId: ids.guardianUser, role: 'GUARDIAN', status: 'active' },
          { userId: ids.pharmacistUser, role: 'PHARMACIST', status: 'active' },
        ])
        .onConflictDoNothing();

      await tx
        .insert(patientProfiles)
        .values({
          id: ids.patientProfile,
          userId: ids.patientUser,
          dateOfBirth: '1958-04-12',
          preferredLanguage: 'kn',
          timezone: 'Asia/Kolkata',
          emergencyContacts: [
            { name: 'Example Guardian', relationship: 'Daughter', phone: '+910000000002' },
          ],
          accessibilityPreferences: { largeText: true, highContrast: true, voiceHints: false },
        })
        .onConflictDoNothing();

      await tx
        .insert(guardianLinks)
        .values({
          patientId: ids.patientProfile,
          guardianUserId: ids.guardianUser,
          relationship: 'daughter',
          status: 'active',
          acceptedAt: new Date(),
        })
        .onConflictDoNothing();

      await tx
        .insert(partners)
        .values({
          id: ids.partnerPharmacy,
          name: 'Demo Care Pharmacy (Fictional)',
          partnerType: 'pharmacy',
          registrationNumber: 'DEMO-KA-PH-0001',
          verificationStatus: 'pending',
        })
        .onConflictDoNothing();

      await tx
        .insert(stockRecords)
        .values({
          partnerId: ids.partnerPharmacy,
          medicineName: 'Example Tablet A',
          strength: '500mg',
          packSize: '10 tablets',
          availabilityStatus: 'in_stock',
          quantityBand: '10-50',
          updatedBy: ids.pharmacistUser,
        })
        .onConflictDoNothing();

      await tx
        .insert(healthDocuments)
        .values([
          {
            id: ids.prescriptionDoc,
            patientId: ids.patientProfile,
            documentType: 'prescription',
            title: 'Sample Prescription (Fictional)',
            storageKey: 'dev/patient-001/sample-rx.pdf',
            mimeType: 'application/pdf',
            fileSize: 20480,
            checksumSha256: 'a'.repeat(64),
            uploadedBy: ids.patientUser,
            sourceType: 'PROVIDER_ISSUED',
            providerName: 'Demo Clinic',
            documentDate: '2026-12-01',
            uploadStatus: 'verified',
          },
          {
            id: ids.labReportDoc,
            patientId: ids.patientProfile,
            documentType: 'lab_report',
            title: 'Sample Lab Report — Unshared (Fictional)',
            storageKey: 'dev/patient-001/sample-lab.pdf',
            mimeType: 'application/pdf',
            fileSize: 40960,
            checksumSha256: 'b'.repeat(64),
            uploadedBy: ids.patientUser,
            sourceType: 'PROVIDER_ISSUED',
            providerName: 'Demo Diagnostics',
            documentDate: '2026-12-10',
            uploadStatus: 'verified',
          },
        ])
        .onConflictDoNothing();

      await tx
        .insert(medicinePlans)
        .values({
          id: ids.medicinePlan,
          patientId: ids.patientProfile,
          medicineName: 'Example Tablet A',
          strength: '500mg',
          dosageForm: 'tablet',
          prescribedDose: '1 tablet',
          instructions: 'After breakfast (fictional example)',
          schedule: { frequency: 'daily', times: ['08:00'], days: [1, 2, 3, 4, 5, 6, 7] },
          prescriberName: 'Dr. Example (Fictional)',
          prescriptionId: ids.prescriptionDoc,
          sourceType: 'PROVIDER_ISSUED',
          startDate: '2026-12-01',
          timezone: 'Asia/Kolkata',
          isActive: true,
          createdBy: ids.patientUser,
        })
        .onConflictDoNothing();

      await tx
        .insert(appointments)
        .values({
          id: ids.appointment,
          patientId: ids.patientProfile,
          appointmentType: 'follow_up',
          title: 'Routine Follow-up (Fictional)',
          scheduledStart: new Date('2026-12-28T05:00:00.000Z'),
          scheduledEnd: new Date('2026-12-28T05:30:00.000Z'),
          timezone: 'Asia/Kolkata',
          location: 'Demo Clinic, Bengaluru',
          status: 'scheduled',
          createdBy: ids.patientUser,
        })
        .onConflictDoNothing();

      await tx
        .insert(careAlerts)
        .values({
          id: ids.careAlert,
          patientId: ids.patientProfile,
          alertType: 'medicine',
          referenceId: ids.medicinePlan,
          title: 'Morning Reminder',
          safeMessage: 'You have a scheduled reminder. Open G-Health to view the details.',
          scheduledAt: new Date('2026-12-25T02:30:00.000Z'),
          timezone: 'Asia/Kolkata',
          status: 'scheduled',
          priority: 'normal',
          escalationEnabled: true,
          createdBy: ids.patientUser,
        })
        .onConflictDoNothing();

      // Grant guardian access to prescriptionDoc ONLY — labReportDoc remains unshared!
      await tx
        .insert(consentGrants)
        .values({
          id: ids.consentGrant,
          patientId: ids.patientProfile,
          grantorUserId: ids.patientUser,
          granteeUserId: ids.guardianUser,
          resourceType: 'health_document',
          resourceId: ids.prescriptionDoc,
          permission: 'VIEW_DOCUMENTS',
          purpose: 'Help manage fictional refill prescription',
          status: 'active',
        })
        .onConflictDoNothing();

      await tx
        .insert(consentEvents)
        .values({
          consentId: ids.consentGrant,
          actorId: ids.patientUser,
          action: 'granted',
          metadata: { source: 'dev_seed' },
        })
        .onConflictDoNothing();

      await tx
        .insert(auditEvents)
        .values({
          actorId: ids.patientUser,
          patientId: ids.patientProfile,
          action: 'CONSENT_GRANTED',
          resourceType: 'consent_grant',
          resourceId: ids.consentGrant,
          metadata: { source: 'dev_seed' },
        })
        .onConflictDoNothing();
    });

    console.log('Development seed completed (fictional data only).');
  } finally {
    await pool.end();
  }
}

runSeed().catch((err: unknown) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
