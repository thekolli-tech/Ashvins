import { Injectable, NotFoundException } from '@nestjs/common';
import { and, appDevices, eq } from '@g-health/database';
import type { DevicePlatform, DeviceView } from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

function toView(row: typeof appDevices.$inferSelect): DeviceView {
  return {
    id: row.id,
    deviceId: row.deviceId,
    platform: row.platform as DevicePlatform,
    deviceName: row.deviceName,
    appVersion: row.appVersion,
    hasPushToken: Boolean(row.pushToken),
    lastSeenAt: row.lastSeenAt.toISOString(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
  };
}

@Injectable()
export class DevicesService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async registerDevice(
    user: AuthenticatedUser,
    input: {
      deviceId: string;
      platform: DevicePlatform;
      deviceName?: string;
      appVersion?: string;
      pushToken?: string;
    },
  ): Promise<DeviceView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const now = new Date();
        const [existing] = await tx
          .select()
          .from(appDevices)
          .where(and(eq(appDevices.userId, user.id), eq(appDevices.deviceId, input.deviceId)))
          .limit(1);

        let saved: typeof appDevices.$inferSelect;
        if (existing) {
          const [updated] = await tx
            .update(appDevices)
            .set({
              platform: input.platform,
              deviceName: input.deviceName ?? existing.deviceName,
              appVersion: input.appVersion ?? existing.appVersion,
              pushToken: input.pushToken ?? existing.pushToken,
              revokedAt: null,
              lastSeenAt: now,
              updatedAt: now,
            })
            .where(eq(appDevices.id, existing.id))
            .returning();
          if (!updated) throw new Error('Failed to update device.');
          saved = updated;
        } else {
          const [inserted] = await tx
            .insert(appDevices)
            .values({
              userId: user.id,
              deviceId: input.deviceId,
              platform: input.platform,
              deviceName: input.deviceName ?? null,
              appVersion: input.appVersion ?? null,
              pushToken: input.pushToken ?? null,
              lastSeenAt: now,
            })
            .returning();
          if (!inserted) throw new Error('Failed to register device.');
          saved = inserted;
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: existing ? 'DEVICE_UPDATED' : 'DEVICE_REGISTERED',
          resourceType: 'app_device',
          resourceId: saved.id,
          metadata: { platform: saved.platform, hasPushToken: Boolean(saved.pushToken) },
        });

        return toView(saved);
      },
    );
  }

  async listDevices(user: AuthenticatedUser): Promise<DeviceView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx.select().from(appDevices).where(eq(appDevices.userId, user.id));
        return rows.map(toView);
      },
    );
  }

  async revokeDevice(user: AuthenticatedUser, id: string): Promise<DeviceView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(appDevices)
          .where(and(eq(appDevices.id, id), eq(appDevices.userId, user.id)))
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Device not found.');
        }

        const now = new Date();
        const [updated] = await tx
          .update(appDevices)
          .set({ revokedAt: now, pushToken: null, updatedAt: now })
          .where(eq(appDevices.id, id))
          .returning();

        if (!updated) throw new Error('Failed to revoke device.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'DEVICE_REVOKED',
          resourceType: 'app_device',
          resourceId: updated.id,
          metadata: { platform: updated.platform },
        });

        return toView(updated);
      },
    );
  }
}
