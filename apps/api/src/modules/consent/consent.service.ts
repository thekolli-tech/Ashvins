import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, consentGrants, desc, eq } from '@g-health/database';
import type { ConsentGrantView, ConsentPermission } from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

function toView(row: typeof consentGrants.$inferSelect): ConsentGrantView {
  return {
    id: row.id,
    patientId: row.patientId,
    granteeUserId: row.granteeUserId,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    permission: row.permission as ConsentPermission,
    purpose: row.purpose,
    status: row.status as ConsentGrantView['status'],
    grantedAt: row.grantedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
  };
}

@Injectable()
export class ConsentService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async list(user: AuthenticatedUser): Promise<ConsentGrantView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx.select().from(consentGrants).orderBy(desc(consentGrants.grantedAt));
        return rows.map(toView);
      },
    );
  }

  async grant(
    user: AuthenticatedUser,
    input: {
      granteeUserId: string;
      resourceType: string;
      resourceId?: string | null;
      permission: ConsentPermission;
      purpose: string;
      expiresAt?: string | null;
    },
  ): Promise<ConsentGrantView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Only a patient can grant consent.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [created] = await tx
          .insert(consentGrants)
          .values({
            patientId: user.patientProfileId!,
            grantorUserId: user.id,
            granteeUserId: input.granteeUserId,
            resourceType: input.resourceType,
            resourceId: input.resourceId ?? null,
            permission: input.permission,
            purpose: input.purpose,
            status: 'active',
            expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          })
          .returning();

        if (!created) throw new Error('Failed to create consent grant.');

        await this.auditService.recordConsentEvent(tx, {
          consentId: created.id,
          actorId: user.id,
          action: 'granted',
          metadata: { permission: input.permission, resourceType: input.resourceType },
        });
        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'CONSENT_GRANTED',
          resourceType: 'consent_grant',
          resourceId: created.id,
          metadata: { permission: input.permission, resourceType: input.resourceType },
        });

        return toView(created);
      },
    );
  }

  async revoke(user: AuthenticatedUser, id: string, reason?: string): Promise<ConsentGrantView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Only a patient can revoke consent.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(consentGrants)
          .where(and(eq(consentGrants.id, id), eq(consentGrants.patientId, user.patientProfileId!)))
          .limit(1);

        if (!existing) throw new NotFoundException('Consent grant not found.');

        const [updated] = await tx
          .update(consentGrants)
          .set({
            status: 'revoked',
            revokedAt: new Date(),
            revocationReason: reason ?? null,
          })
          .where(eq(consentGrants.id, id))
          .returning();

        if (!updated) throw new Error('Failed to revoke consent grant.');

        await this.auditService.recordConsentEvent(tx, {
          consentId: updated.id,
          actorId: user.id,
          action: 'revoked',
          metadata: { reason: reason ?? undefined },
        });
        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'CONSENT_REVOKED',
          resourceType: 'consent_grant',
          resourceId: updated.id,
        });

        return toView(updated);
      },
    );
  }
}
