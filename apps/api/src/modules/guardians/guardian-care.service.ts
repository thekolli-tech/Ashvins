import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  appointments,
  careNotes,
  consentGrants,
  dailyCheckins,
  desc,
  eq,
  guardianLinks,
  healthDocuments,
  isNull,
  medicinePlans,
} from '@g-health/database';
import type {
  AppointmentView,
  CareNoteView,
  CareNoteVisibility,
  DailyCheckinView,
  DocumentType,
  GuardianPatientOverview,
  HealthDocumentView,
  MedicinePlanView,
} from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

export const MISSED_REMINDER_NOTE =
  'A missed reminder is not proof that medication was not taken. Check in kindly with the patient.';

export function evaluatePermissionStatus(
  grants: Array<{ permission: string; status: string; expiresAt: Date | null }>,
  requiredPermission: string,
  now = new Date(),
): 'authorized' | 'not_shared' {
  const allowed = grants.some(
    (g) =>
      g.permission === requiredPermission &&
      g.status === 'active' &&
      (!g.expiresAt || g.expiresAt > now),
  );
  return allowed ? 'authorized' : 'not_shared';
}

@Injectable()
export class GuardianCareService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async getPatientOverview(
    user: AuthenticatedUser,
    patientId: string,
  ): Promise<GuardianPatientOverview> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [link] = await tx
          .select()
          .from(guardianLinks)
          .where(
            and(
              eq(guardianLinks.patientId, patientId),
              eq(guardianLinks.guardianUserId, user.id),
              eq(guardianLinks.status, 'active'),
            ),
          )
          .limit(1);

        if (!link) {
          throw new ForbiddenException(
            'Active guardian relationship required to view patient care overview.',
          );
        }

        const grants = await tx
          .select({
            permission: consentGrants.permission,
            status: consentGrants.status,
            expiresAt: consentGrants.expiresAt,
          })
          .from(consentGrants)
          .where(
            and(
              eq(consentGrants.patientId, patientId),
              eq(consentGrants.granteeUserId, user.id),
              eq(consentGrants.status, 'active'),
            ),
          );

        const now = new Date();
        const permissions = {
          medicines: evaluatePermissionStatus(grants, 'VIEW_MEDICINES', now),
          appointments: evaluatePermissionStatus(grants, 'VIEW_APPOINTMENTS', now),
          documents: evaluatePermissionStatus(grants, 'VIEW_DOCUMENTS', now),
          careStatus: evaluatePermissionStatus(grants, 'VIEW_CARE_STATUS', now),
        };

        const meds: MedicinePlanView[] =
          permissions.medicines === 'authorized'
            ? (
                await tx
                  .select()
                  .from(medicinePlans)
                  .where(eq(medicinePlans.patientId, patientId))
              ).map((r) => ({
                id: r.id,
                patientId: r.patientId,
                medicineName: r.medicineName,
                strength: r.strength,
                dosageForm: r.dosageForm,
                prescribedDose: r.prescribedDose,
                instructions: r.instructions,
                schedule: r.schedule,
                prescriberName: r.prescriberName,
                prescriptionId: r.prescriptionId,
                sourceType: r.sourceType as MedicinePlanView['sourceType'],
                startDate: r.startDate,
                endDate: r.endDate,
                timezone: r.timezone,
                isActive: r.isActive,
                createdAt: r.createdAt.toISOString(),
                updatedAt: r.updatedAt.toISOString(),
              }))
            : [];

        const appts: AppointmentView[] =
          permissions.appointments === 'authorized'
            ? (
                await tx
                  .select()
                  .from(appointments)
                  .where(eq(appointments.patientId, patientId))
              ).map((r) => ({
                id: r.id,
                patientId: r.patientId,
                appointmentType: r.appointmentType,
                title: r.title,
                scheduledStart: r.scheduledStart.toISOString(),
                scheduledEnd: r.scheduledEnd?.toISOString() ?? null,
                timezone: r.timezone,
                location: r.location,
                status: r.status as AppointmentView['status'],
                notes: r.notes,
                createdAt: r.createdAt.toISOString(),
                updatedAt: r.updatedAt.toISOString(),
              }))
            : [];

        const docs: HealthDocumentView[] =
          permissions.documents === 'authorized'
            ? (
                await tx
                  .select()
                  .from(healthDocuments)
                  .where(
                    and(
                      eq(healthDocuments.patientId, patientId),
                      isNull(healthDocuments.deletedAt),
                    ),
                  )
              ).map((r) => ({
                id: r.id,
                patientId: r.patientId,
                documentType: r.documentType as DocumentType,
                title: r.title,
                description: r.description,
                mimeType: r.mimeType,
                fileSize: r.fileSize,
                checksumSha256: r.checksumSha256,
                sourceType: r.sourceType as HealthDocumentView['sourceType'],
                providerName: r.providerName,
                documentDate: r.documentDate,
                uploadStatus: r.uploadStatus as HealthDocumentView['uploadStatus'],
                createdAt: r.createdAt.toISOString(),
              }))
            : [];

        const notes: CareNoteView[] =
          permissions.careStatus === 'authorized'
            ? (
                await tx
                  .select()
                  .from(careNotes)
                  .where(eq(careNotes.patientId, patientId))
                  .orderBy(desc(careNotes.createdAt))
              ).map((r) => ({
                id: r.id,
                patientId: r.patientId,
                authorId: r.authorId,
                note: r.note,
                visibility: r.visibility as CareNoteVisibility,
                sourceLabel:
                  r.authorId === user.id ? 'GUARDIAN_ENTERED' : 'PATIENT_ENTERED',
                createdAt: r.createdAt.toISOString(),
                updatedAt: r.updatedAt.toISOString(),
              }))
            : [];

        const checkins: DailyCheckinView[] =
          permissions.careStatus === 'authorized'
            ? (
                await tx
                  .select()
                  .from(dailyCheckins)
                  .where(eq(dailyCheckins.patientId, patientId))
                  .orderBy(desc(dailyCheckins.scheduledAt))
                  .limit(14)
              ).map((r) => ({
                id: r.id,
                patientId: r.patientId,
                scheduledAt: r.scheduledAt.toISOString(),
                completedAt: r.completedAt?.toISOString() ?? null,
                status: r.status as DailyCheckinView['status'],
                createdAt: r.createdAt.toISOString(),
              }))
            : [];

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId,
          action: 'GUARDIAN_OVERVIEW_VIEWED',
          resourceType: 'patient_profile',
          resourceId: patientId,
          metadata: { permissions },
        });

        return {
          patientId,
          relationshipActive: true,
          permissions,
          medicines: meds,
          appointments: appts,
          documents: docs,
          careNotes: notes,
          checkins,
          escalationNote: MISSED_REMINDER_NOTE,
        };
      },
    );
  }

  async listNotes(user: AuthenticatedUser, patientId: string): Promise<CareNoteView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(careNotes)
          .where(eq(careNotes.patientId, patientId))
          .orderBy(desc(careNotes.createdAt));

        return rows.map((r) => ({
          id: r.id,
          patientId: r.patientId,
          authorId: r.authorId,
          note: r.note,
          visibility: r.visibility as CareNoteVisibility,
          sourceLabel:
            user.patientProfileId === patientId && r.authorId === user.id
              ? 'PATIENT_ENTERED'
              : 'GUARDIAN_ENTERED',
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        }));
      },
    );
  }

  async createNote(
    user: AuthenticatedUser,
    patientId: string,
    input: { note: string; visibility: CareNoteVisibility },
  ): Promise<CareNoteView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [created] = await tx
          .insert(careNotes)
          .values({
            patientId,
            authorId: user.id,
            note: input.note,
            visibility: input.visibility,
          })
          .returning();

        if (!created) {
          throw new ForbiddenException('Not authorized to add a care note for this patient.');
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId,
          action: 'CARE_NOTE_CREATED',
          resourceType: 'care_note',
          resourceId: created.id,
          metadata: { visibility: input.visibility },
        });

        return {
          id: created.id,
          patientId: created.patientId,
          authorId: created.authorId,
          note: created.note,
          visibility: created.visibility as CareNoteVisibility,
          sourceLabel:
            user.patientProfileId === patientId ? 'PATIENT_ENTERED' : 'GUARDIAN_ENTERED',
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        };
      },
    );
  }

  async listCheckins(user: AuthenticatedUser, patientId: string): Promise<DailyCheckinView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(dailyCheckins)
          .where(eq(dailyCheckins.patientId, patientId))
          .orderBy(desc(dailyCheckins.scheduledAt))
          .limit(30);

        return rows.map((r) => ({
          id: r.id,
          patientId: r.patientId,
          scheduledAt: r.scheduledAt.toISOString(),
          completedAt: r.completedAt?.toISOString() ?? null,
          status: r.status as DailyCheckinView['status'],
          createdAt: r.createdAt.toISOString(),
        }));
      },
    );
  }

  /**
   * Allows a linked family member (guardian) WITH explicit active MANAGE_REMINDERS
   * consent to delete a patient's medicine reminder. Every deletion is audited.
   */
  async deletePatientMedicineReminder(
    user: AuthenticatedUser,
    patientId: string,
    medicinePlanId: string,
  ): Promise<{ deleted: true; medicinePlanId: string; patientId: string }> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [link] = await tx
          .select({ id: guardianLinks.id })
          .from(guardianLinks)
          .where(
            and(
              eq(guardianLinks.patientId, patientId),
              eq(guardianLinks.guardianUserId, user.id),
              eq(guardianLinks.status, 'active'),
            ),
          )
          .limit(1);

        if (!link) {
          throw new ForbiddenException(
            'Active guardian relationship required to delete a patient medicine reminder.',
          );
        }

        const grants = await tx
          .select({
            permission: consentGrants.permission,
            status: consentGrants.status,
            expiresAt: consentGrants.expiresAt,
          })
          .from(consentGrants)
          .where(
            and(
              eq(consentGrants.patientId, patientId),
              eq(consentGrants.granteeUserId, user.id),
              eq(consentGrants.status, 'active'),
            ),
          );

        if (evaluatePermissionStatus(grants, 'MANAGE_REMINDERS') !== 'authorized') {
          throw new ForbiddenException(
            'Patient has not granted MANAGE_REMINDERS permission for deleting medicine reminders.',
          );
        }

        const [deleted] = await tx
          .delete(medicinePlans)
          .where(
            and(
              eq(medicinePlans.id, medicinePlanId),
              eq(medicinePlans.patientId, patientId),
            ),
          )
          .returning({ id: medicinePlans.id, medicineName: medicinePlans.medicineName });

        if (!deleted) {
          throw new NotFoundException('Medicine reminder not found for this patient.');
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId,
          action: 'GUARDIAN_MEDICINE_REMINDER_DELETED',
          resourceType: 'medicine_plan',
          resourceId: medicinePlanId,
          metadata: { medicineName: deleted.medicineName },
        });

        return { deleted: true, medicinePlanId, patientId };
      },
    );
  }
}
