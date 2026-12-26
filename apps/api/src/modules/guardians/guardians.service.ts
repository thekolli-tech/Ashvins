import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, guardianLinks, inArray, or, userRoles } from '@g-health/database';
import type { GuardianInvitationView, GuardianLinkStatus } from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

function toView(row: typeof guardianLinks.$inferSelect): GuardianInvitationView {
  return {
    id: row.id,
    patientId: row.patientId,
    guardianUserId: row.guardianUserId,
    guardianPhone: row.guardianPhone,
    relationship: row.relationship,
    status: row.status as GuardianLinkStatus,
    invitedAt: row.invitedAt.toISOString(),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
  };
}

@Injectable()
export class GuardiansService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async createInvitation(
    user: AuthenticatedUser,
    input: { guardianPhone: string; relationship: string; expiresInHours: number },
  ): Promise<GuardianInvitationView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Complete patient onboarding before inviting a guardian.');
    }
    if (input.guardianPhone === user.phone) {
      throw new BadRequestException('You cannot invite your own phone number as a guardian.');
    }

    const expiresAt = new Date(Date.now() + input.expiresInHours * 3600 * 1000);

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const existing = await tx
          .select({ id: guardianLinks.id })
          .from(guardianLinks)
          .where(
            and(
              eq(guardianLinks.patientId, user.patientProfileId!),
              eq(guardianLinks.guardianPhone, input.guardianPhone),
              inArray(guardianLinks.status, ['invited', 'active']),
            ),
          )
          .limit(1);

        if (existing.length > 0) {
          throw new ConflictException(
            'An active or pending guardian invitation already exists for this phone number.',
          );
        }

        const [created] = await tx
          .insert(guardianLinks)
          .values({
            patientId: user.patientProfileId!,
            guardianUserId: null,
            guardianPhone: input.guardianPhone,
            relationship: input.relationship,
            status: 'invited',
            expiresAt,
          })
          .returning();

        if (!created) throw new Error('Failed to create guardian invitation.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'GUARDIAN_INVITATION_CREATED',
          resourceType: 'guardian_link',
          resourceId: created.id,
          metadata: { relationship: input.relationship, expiresAt: expiresAt.toISOString() },
        });

        return toView(created);
      },
    );
  }

  async listInvitations(user: AuthenticatedUser): Promise<GuardianInvitationView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(guardianLinks)
          .where(eq(guardianLinks.status, 'invited'));
        return rows.map(toView);
      },
    );
  }

  async acceptInvitation(
    user: AuthenticatedUser,
    invitationId: string,
  ): Promise<GuardianInvitationView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [invite] = await tx
          .select()
          .from(guardianLinks)
          .where(eq(guardianLinks.id, invitationId))
          .limit(1);

        if (!invite) {
          throw new NotFoundException('Guardian invitation not found.');
        }
        if (invite.status === 'revoked') {
          throw new ForbiddenException('This invitation has been revoked.');
        }
        if (invite.status !== 'invited') {
          throw new BadRequestException(`Invitation cannot be accepted in status '${invite.status}'.`);
        }
        if (invite.expiresAt && invite.expiresAt <= new Date()) {
          throw new ForbiddenException('This invitation has expired.');
        }
        if (
          invite.guardianPhone !== user.phone &&
          invite.guardianUserId !== user.id
        ) {
          throw new ForbiddenException('This invitation does not belong to your verified account.');
        }
        if (invite.patientId === user.patientProfileId) {
          throw new BadRequestException('A patient cannot accept their own guardian invitation.');
        }

        const now = new Date();
        const [updated] = await tx
          .update(guardianLinks)
          .set({
            guardianUserId: user.id,
            status: 'active',
            acceptedAt: now,
            updatedAt: now,
          })
          .where(eq(guardianLinks.id, invitationId))
          .returning();

        if (!updated) throw new Error('Failed to accept guardian invitation.');

        // Server-controlled role assignment — GUARDIAN link NEVER grants record access without consent
        await tx
          .insert(userRoles)
          .values({ userId: user.id, role: 'GUARDIAN', status: 'active' })
          .onConflictDoNothing();

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: updated.patientId,
          action: 'GUARDIAN_INVITATION_ACCEPTED',
          resourceType: 'guardian_link',
          resourceId: updated.id,
          metadata: { note: 'No automatic health-record access granted; explicit consent required.' },
        });

        return toView(updated);
      },
    );
  }

  async rejectInvitation(
    user: AuthenticatedUser,
    invitationId: string,
  ): Promise<GuardianInvitationView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [invite] = await tx
          .select()
          .from(guardianLinks)
          .where(eq(guardianLinks.id, invitationId))
          .limit(1);

        if (!invite) {
          throw new NotFoundException('Guardian invitation not found.');
        }
        if (invite.status !== 'invited') {
          throw new BadRequestException(`Invitation cannot be rejected in status '${invite.status}'.`);
        }
        if (invite.guardianPhone !== user.phone && invite.guardianUserId !== user.id) {
          throw new ForbiddenException('This invitation does not belong to your verified account.');
        }

        const now = new Date();
        const [updated] = await tx
          .update(guardianLinks)
          .set({ guardianUserId: user.id, status: 'declined', updatedAt: now })
          .where(eq(guardianLinks.id, invitationId))
          .returning();

        if (!updated) throw new Error('Failed to reject guardian invitation.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: updated.patientId,
          action: 'GUARDIAN_INVITATION_REJECTED',
          resourceType: 'guardian_link',
          resourceId: updated.id,
        });

        return toView(updated);
      },
    );
  }

  async listRelationships(user: AuthenticatedUser): Promise<GuardianInvitationView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(guardianLinks)
          .where(
            or(
              eq(guardianLinks.guardianUserId, user.id),
              user.patientProfileId ? eq(guardianLinks.patientId, user.patientProfileId) : eq(guardianLinks.guardianUserId, user.id),
            ),
          );
        return rows.map(toView);
      },
    );
  }

  async revokeRelationship(
    user: AuthenticatedUser,
    relationshipId: string,
  ): Promise<GuardianInvitationView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Only the patient can revoke a guardian relationship.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(guardianLinks)
          .where(
            and(
              eq(guardianLinks.id, relationshipId),
              eq(guardianLinks.patientId, user.patientProfileId!),
            ),
          )
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Guardian relationship not found.');
        }

        const now = new Date();
        const [updated] = await tx
          .update(guardianLinks)
          .set({ status: 'revoked', revokedAt: now, updatedAt: now })
          .where(eq(guardianLinks.id, relationshipId))
          .returning();

        if (!updated) throw new Error('Failed to revoke guardian relationship.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: updated.patientId,
          action: 'GUARDIAN_RELATIONSHIP_REVOKED',
          resourceType: 'guardian_link',
          resourceId: updated.id,
        });

        return toView(updated);
      },
    );
  }
}
