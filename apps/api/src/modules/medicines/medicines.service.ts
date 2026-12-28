import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  careAlerts,
  desc,
  eq,
  medicinePlans,
  refillRequests,
  reminderOccurrences,
} from '@g-health/database';
import type {
  MedicinePlanView,
  MedicineSchedule,
  RefillRequestView,
  RefillStatus,
  ReminderOccurrenceAction,
  ReminderOccurrenceView,
} from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

export const LOCK_SCREEN_SAFE_MESSAGE =
  'You have a scheduled reminder. Open Jiya One to view the details.';

function toPlanView(row: typeof medicinePlans.$inferSelect): MedicinePlanView {
  return {
    id: row.id,
    patientId: row.patientId,
    medicineName: row.medicineName,
    strength: row.strength,
    dosageForm: row.dosageForm,
    prescribedDose: row.prescribedDose,
    instructions: row.instructions,
    schedule: row.schedule,
    prescriberName: row.prescriberName,
    prescriptionId: row.prescriptionId,
    sourceType: row.sourceType as 'PROVIDER_ISSUED' | 'PATIENT_ENTERED',
    startDate: row.startDate,
    endDate: row.endDate,
    timezone: row.timezone,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toOccurrenceView(row: typeof reminderOccurrences.$inferSelect): ReminderOccurrenceView {
  return {
    id: row.id,
    alertId: row.alertId,
    scheduledAt: row.scheduledAt.toISOString(),
    localTimezone: row.localTimezone,
    occurrenceStatus: row.occurrenceStatus as ReminderOccurrenceView['occurrenceStatus'],
    actionAt: row.actionAt?.toISOString() ?? null,
    actionBy: row.actionBy,
    idempotencyKey: row.idempotencyKey,
  };
}

@Injectable()
export class MedicinesService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async listPlans(user: AuthenticatedUser): Promise<MedicinePlanView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(medicinePlans)
          .orderBy(desc(medicinePlans.createdAt));
        return rows.map(toPlanView);
      },
    );
  }

  async createPlan(
    user: AuthenticatedUser,
    input: {
      medicineName: string;
      strength?: string;
      dosageForm?: string;
      prescribedDose?: string;
      instructions?: string;
      schedule: MedicineSchedule;
      prescriberName?: string;
      prescriptionId?: string;
      sourceType: 'PROVIDER_ISSUED' | 'PATIENT_ENTERED';
      startDate: string;
      endDate?: string | null;
      timezone: string;
    },
  ): Promise<MedicinePlanView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Complete patient onboarding before adding medicines.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [created] = await tx
          .insert(medicinePlans)
          .values({
            patientId: user.patientProfileId!,
            medicineName: input.medicineName,
            strength: input.strength ?? null,
            dosageForm: input.dosageForm ?? null,
            prescribedDose: input.prescribedDose ?? null,
            instructions: input.instructions ?? null,
            schedule: input.schedule,
            prescriberName: input.prescriberName ?? null,
            prescriptionId: input.prescriptionId ?? null,
            sourceType: input.sourceType,
            startDate: input.startDate,
            endDate: input.endDate ?? null,
            timezone: input.timezone,
            isActive: true,
            createdBy: user.id,
          })
          .returning();

        if (!created) throw new Error('Failed to create medicine plan.');

        // Schedule a lock-screen-safe care_alert (never includes medicine name in safeMessage!)
        const firstTime = input.schedule.times[0] ?? '08:00';
        const scheduledAt = new Date(`${input.startDate}T${firstTime}:00.000Z`);
        const [alert] = await tx
          .insert(careAlerts)
          .values({
            patientId: user.patientProfileId!,
            alertType: 'medicine',
            referenceId: created.id,
            title: 'Scheduled Reminder',
            safeMessage: LOCK_SCREEN_SAFE_MESSAGE,
            scheduledAt,
            timezone: input.timezone,
            status: 'scheduled',
            priority: 'normal',
            escalationEnabled: true,
            createdBy: user.id,
          })
          .returning();

        if (alert) {
          await tx
            .insert(reminderOccurrences)
            .values({
              alertId: alert.id,
              scheduledAt,
              localTimezone: input.timezone,
              occurrenceStatus: 'pending',
              idempotencyKey: `med-${created.id}-${input.startDate}-${firstTime}`,
            })
            .onConflictDoNothing();
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'MEDICINE_PLAN_CREATED',
          resourceType: 'medicine_plan',
          resourceId: created.id,
          metadata: { sourceType: input.sourceType, timezone: input.timezone },
        });

        return toPlanView(created);
      },
    );
  }

  /**
   * Records Taken / Skipped / Later idempotently using idempotencyKey so offline
   * reconnection never creates duplicate medication-action records.
   */
  async recordOccurrenceAction(
    user: AuthenticatedUser,
    input: {
      occurrenceId: string;
      idempotencyKey: string;
      action: ReminderOccurrenceAction;
      actionAt: string;
    },
  ): Promise<ReminderOccurrenceView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(reminderOccurrences)
          .where(
            and(
              eq(reminderOccurrences.id, input.occurrenceId),
              eq(reminderOccurrences.idempotencyKey, input.idempotencyKey),
            ),
          )
          .limit(1);

        if (!existing) {
          // Also check idempotencyKey match alone (safe replay)
          const [replayed] = await tx
            .select()
            .from(reminderOccurrences)
            .where(eq(reminderOccurrences.idempotencyKey, input.idempotencyKey))
            .limit(1);
          if (replayed) {
            return toOccurrenceView(replayed);
          }
          throw new NotFoundException('Reminder occurrence not found.');
        }

        // If already recorded with the same action, return idempotently without re-writing
        if (existing.occurrenceStatus === input.action && existing.actionAt) {
          return toOccurrenceView(existing);
        }

        const [updated] = await tx
          .update(reminderOccurrences)
          .set({
            occurrenceStatus: input.action,
            actionAt: new Date(input.actionAt),
            actionBy: user.id,
          })
          .where(eq(reminderOccurrences.id, existing.id))
          .returning();

        if (!updated) throw new Error('Failed to update reminder occurrence.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'REMINDER_ACTION_RECORDED',
          resourceType: 'reminder_occurrence',
          resourceId: updated.id,
          metadata: { status: input.action },
        });

        return toOccurrenceView(updated);
      },
    );
  }

  async createRefillRequest(
    user: AuthenticatedUser,
    input: {
      medicinePlanId: string;
      pharmacyPartnerId?: string;
      prescriptionId?: string;
      patientNote?: string;
    },
  ): Promise<RefillRequestView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Complete patient onboarding before requesting refills.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [plan] = await tx
          .select({ id: medicinePlans.id })
          .from(medicinePlans)
          .where(eq(medicinePlans.id, input.medicinePlanId))
          .limit(1);

        if (!plan) {
          throw new NotFoundException('Referenced medicine plan not found.');
        }

        const [created] = await tx
          .insert(refillRequests)
          .values({
            patientId: user.patientProfileId!,
            medicinePlanId: input.medicinePlanId,
            pharmacyPartnerId: input.pharmacyPartnerId ?? null,
            prescriptionId: input.prescriptionId ?? null,
            status: 'pending',
            patientNote: input.patientNote ?? null,
          })
          .returning();

        if (!created) throw new Error('Failed to create refill request.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'REFILL_REQUEST_CREATED',
          resourceType: 'refill_request',
          resourceId: created.id,
          metadata: { pharmacyPartnerId: input.pharmacyPartnerId ?? null },
        });

        return {
          id: created.id,
          patientId: created.patientId,
          medicinePlanId: created.medicinePlanId,
          pharmacyPartnerId: created.pharmacyPartnerId,
          prescriptionId: created.prescriptionId,
          status: created.status as RefillStatus,
          patientNote: created.patientNote,
          requestedAt: created.requestedAt.toISOString(),
          respondedAt: created.respondedAt?.toISOString() ?? null,
          completedAt: created.completedAt?.toISOString() ?? null,
          updatedAt: created.updatedAt.toISOString(),
        };
      },
    );
  }

  async listMyRefillRequests(user: AuthenticatedUser): Promise<RefillRequestView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(refillRequests)
          .orderBy(desc(refillRequests.requestedAt));
        return rows.map((r) => ({
          id: r.id,
          patientId: r.patientId,
          medicinePlanId: r.medicinePlanId,
          pharmacyPartnerId: r.pharmacyPartnerId,
          prescriptionId: r.prescriptionId,
          status: r.status as RefillStatus,
          patientNote: r.patientNote,
          requestedAt: r.requestedAt.toISOString(),
          respondedAt: r.respondedAt?.toISOString() ?? null,
          completedAt: r.completedAt?.toISOString() ?? null,
          updatedAt: r.updatedAt.toISOString(),
        }));
      },
    );
  }
}
