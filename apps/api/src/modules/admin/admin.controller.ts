import { BadRequestException, Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { desc, eq, partners, userRoles, users } from '@g-health/database';
import type { PartnerType, PartnerVerificationStatus, PartnerView, UserRole } from '@g-health/shared-types';
import { verifyPartnerSchema } from '@g-health/validation';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { DatabaseService } from '../database/database.service';

const assignRoleSchema = z
  .object({
    role: z.enum([
      'PATIENT',
      'GUARDIAN',
      'PHARMACIST',
      'DOCTOR',
      'CLINIC_STAFF',
      'HOSPITAL_STAFF',
      'LAB_STAFF',
      'ADMIN',
      'SUPPORT_AGENT',
    ]),
    status: z.enum(['active', 'revoked']).default('active'),
  })
  .strict();

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  @Post('users/:userId/roles')
  @ApiOperation({ summary: 'Assign or revoke a user role (ADMIN only, audited)' })
  async assignRole(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = assignRoleSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const body = parsed.data as { role: UserRole; status: 'active' | 'revoked' };

    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const [target] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, targetUserId))
          .limit(1);

        if (!target) {
          throw new NotFoundException('Target user not found.');
        }

        await tx
          .insert(userRoles)
          .values({ userId: targetUserId, role: body.role, status: body.status })
          .onConflictDoUpdate({
            target: [userRoles.userId, userRoles.role],
            set: { status: body.status },
          });

        await this.auditService.recordEvent(tx, {
          actorId: adminUser.id,
          action: body.status === 'active' ? 'ROLE_ASSIGNED' : 'ROLE_REVOKED',
          resourceType: 'user_role',
          resourceId: targetUserId,
          metadata: { role: body.role, status: body.status },
        });

        return { userId: targetUserId, role: body.role, status: body.status };
      },
    );
  }

  @Get('partners')
  @ApiOperation({ summary: 'List partners for administrative verification review (ADMIN only)' })
  async listPartners(@CurrentUser() adminUser: AuthenticatedUser): Promise<PartnerView[]> {
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx.select().from(partners).orderBy(desc(partners.createdAt));
        return rows.map((row) => ({
          id: row.id,
          name: row.name,
          partnerType: row.partnerType as PartnerType,
          registrationNumber: row.registrationNumber,
          verificationStatus: row.verificationStatus as PartnerVerificationStatus,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        }));
      },
    );
  }

  @Patch('partners/:id/verify')
  @ApiOperation({ summary: 'Approve, reject, suspend, or reset a partner verification status (ADMIN only)' })
  async verifyPartner(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) partnerId: string,
    @Body() rawBody: unknown,
  ): Promise<PartnerView> {
    const parsed = verifyPartnerSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }

    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const [updated] = await tx
          .update(partners)
          .set({
            verificationStatus: parsed.data.verificationStatus,
            updatedAt: new Date(),
          })
          .where(eq(partners.id, partnerId))
          .returning();

        if (!updated) throw new NotFoundException('Partner not found.');

        await this.auditService.recordEvent(tx, {
          actorId: adminUser.id,
          action: 'PARTNER_VERIFICATION_UPDATED',
          resourceType: 'partner',
          resourceId: partnerId,
          metadata: {
            verificationStatus: parsed.data.verificationStatus,
            reason: parsed.data.reason ?? undefined,
          },
        });

        return {
          id: updated.id,
          name: updated.name,
          partnerType: updated.partnerType as PartnerType,
          registrationNumber: updated.registrationNumber,
          verificationStatus: updated.verificationStatus as PartnerVerificationStatus,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );
  }
}
