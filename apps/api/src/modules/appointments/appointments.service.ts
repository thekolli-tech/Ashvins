import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { appointments, asc, careAlerts, eq } from '@g-health/database';
import type { AppointmentView } from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import { LOCK_SCREEN_SAFE_MESSAGE } from '../medicines/medicines.service';

function toView(row: typeof appointments.$inferSelect): AppointmentView {
  return {
    id: row.id,
    patientId: row.patientId,
    appointmentType: row.appointmentType,
    title: row.title,
    scheduledStart: row.scheduledStart.toISOString(),
    scheduledEnd: row.scheduledEnd?.toISOString() ?? null,
    timezone: row.timezone,
    location: row.location,
    status: row.status as AppointmentView['status'],
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async list(user: AuthenticatedUser): Promise<AppointmentView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx.select().from(appointments).orderBy(asc(appointments.scheduledStart));
        return rows.map(toView);
      },
    );
  }

  async create(
    user: AuthenticatedUser,
    input: {
      appointmentType: string;
      title: string;
      scheduledStart: string;
      scheduledEnd?: string | null;
      timezone: string;
      location?: string;
      notes?: string;
    },
  ): Promise<AppointmentView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Complete patient onboarding before booking appointments.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const start = new Date(input.scheduledStart);
        const [created] = await tx
          .insert(appointments)
          .values({
            patientId: user.patientProfileId!,
            appointmentType: input.appointmentType,
            title: input.title,
            scheduledStart: start,
            scheduledEnd: input.scheduledEnd ? new Date(input.scheduledEnd) : null,
            timezone: input.timezone,
            location: input.location ?? null,
            notes: input.notes ?? null,
            status: 'scheduled',
            createdBy: user.id,
          })
          .returning();

        if (!created) throw new Error('Failed to create appointment.');

        await tx.insert(careAlerts).values({
          patientId: user.patientProfileId!,
          alertType: 'appointment',
          referenceId: created.id,
          title: 'Upcoming Appointment',
          safeMessage: LOCK_SCREEN_SAFE_MESSAGE,
          scheduledAt: start,
          timezone: input.timezone,
          status: 'scheduled',
          priority: 'normal',
          escalationEnabled: false,
          createdBy: user.id,
        });

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'APPOINTMENT_CREATED',
          resourceType: 'appointment',
          resourceId: created.id,
          metadata: { appointmentType: input.appointmentType },
        });

        return toView(created);
      },
    );
  }

  async cancel(user: AuthenticatedUser, id: string): Promise<AppointmentView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(appointments)
          .where(eq(appointments.id, id))
          .limit(1);

        if (!existing) throw new NotFoundException('Appointment not found.');

        const [updated] = await tx
          .update(appointments)
          .set({ status: 'cancelled', updatedAt: new Date() })
          .where(eq(appointments.id, id))
          .returning();

        if (!updated) throw new Error('Failed to cancel appointment.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: updated.patientId,
          action: 'APPOINTMENT_CANCELLED',
          resourceType: 'appointment',
          resourceId: updated.id,
        });

        return toView(updated);
      },
    );
  }
}
