import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  and,
  appDevices,
  appointments,
  auditEvents,
  desc,
  eq,
  healthDocuments,
  inArray,
  isNull,
  medicinePlans,
  partners,
  sql,
  supportTickets,
  userRoles,
  users,
} from '@g-health/database';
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

const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

const listUsersQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'suspended', 'deactivated']).optional(),
  search: z.string().trim().max(100).optional(),
});

const listAuditQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(80).optional(),
  resourceType: z.string().trim().max(60).optional(),
});

const listTicketsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['open', 'in_progress', 'waiting_user', 'resolved', 'closed']).optional(),
  category: z.string().trim().max(60).optional(),
});

const updateTicketSchema = z
  .object({
    status: z.enum(['open', 'in_progress', 'waiting_user', 'resolved', 'closed']),
    assignedTo: z.string().uuid().nullable().optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

const REDACTED_METADATA_KEYS = new Set([
  'otp',
  'token',
  'idToken',
  'authorization',
  'password',
  'privateKey',
  'secret',
  'pushToken',
]);

function redactMetadata(meta: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!meta) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    out[k] = REDACTED_METADATA_KEYS.has(k) ? '[REDACTED]' : v;
  }
  return out;
}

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

  @Get('users')
  @ApiOperation({ summary: 'List users with active roles and status (ADMIN only, paginated, no PHI)' })
  async listUsers(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Query() rawQuery: Record<string, unknown>,
  ) {
    const parsed = listUsersQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid query parameters',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const { limit, offset, status, search } = parsed.data;
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const conditions = [];
        if (status) conditions.push(eq(users.status, status));
        if (search && search.length > 0) {
          const pattern = `%${search.toLowerCase()}%`;
          conditions.push(
            sql`(lower(${users.fullName}) LIKE ${pattern} OR lower(${users.phone}) LIKE ${pattern})`,
          );
        }
        const rows = await tx
          .select({
            id: users.id,
            fullName: users.fullName,
            phone: users.phone,
            email: users.email,
            status: users.status,
            createdAt: users.createdAt,
            updatedAt: users.updatedAt,
          })
          .from(users)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(users.createdAt))
          .limit(limit)
          .offset(offset);

        const ids = rows.map((r) => r.id);
        const roleRows =
          ids.length > 0
            ? await tx
                .select({ userId: userRoles.userId, role: userRoles.role, status: userRoles.status })
                .from(userRoles)
                .where(inArray(userRoles.userId, ids))
            : [];

        const rolesByUser = new Map<string, string[]>();
        for (const rr of roleRows) {
          if (rr.status !== 'active') continue;
          const prev = rolesByUser.get(rr.userId) ?? [];
          prev.push(rr.role);
          rolesByUser.set(rr.userId, prev);
        }

        const [countRow] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(users)
          .where(conditions.length > 0 ? and(...conditions) : undefined);

        return {
          items: rows.map((r) => ({
            id: r.id,
            fullName: r.fullName,
            phone: r.phone,
            email: r.email,
            status: r.status,
            roles: rolesByUser.get(r.id) ?? [],
            createdAt: r.createdAt.toISOString(),
            updatedAt: r.updatedAt.toISOString(),
          })),
          total: Number(countRow?.total ?? 0),
          limit,
          offset,
        };
      },
    );
  }

  @Get('audit-events')
  @ApiOperation({ summary: 'Read-only paginated audit ledger (ADMIN only, secrets redacted)' })
  async listAuditEvents(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Query() rawQuery: Record<string, unknown>,
  ) {
    const parsed = listAuditQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid query parameters',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const { limit, offset, action, resourceType } = parsed.data;
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const conditions = [];
        if (action) conditions.push(eq(auditEvents.action, action));
        if (resourceType) conditions.push(eq(auditEvents.resourceType, resourceType));

        const rows = await tx
          .select({
            id: auditEvents.id,
            actorId: auditEvents.actorId,
            action: auditEvents.action,
            resourceType: auditEvents.resourceType,
            resourceId: auditEvents.resourceId,
            timestamp: auditEvents.timestamp,
            metadata: auditEvents.metadata,
          })
          .from(auditEvents)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(auditEvents.timestamp))
          .limit(limit)
          .offset(offset);

        const [countRow] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(auditEvents)
          .where(conditions.length > 0 ? and(...conditions) : undefined);

        return {
          items: rows.map((r) => ({
            id: r.id,
            actorId: r.actorId,
            action: r.action,
            resourceType: r.resourceType,
            resourceId: r.resourceId,
            timestamp: r.timestamp.toISOString(),
            metadata: redactMetadata(r.metadata),
          })),
          total: Number(countRow?.total ?? 0),
          limit,
          offset,
        };
      },
    );
  }

  @Get('support-tickets')
  @ApiOperation({ summary: 'List support tickets (ADMIN only, paginated)' })
  async listSupportTickets(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Query() rawQuery: Record<string, unknown>,
  ) {
    const parsed = listTicketsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid query parameters',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const { limit, offset, status, category } = parsed.data;
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const conditions = [];
        if (status) conditions.push(eq(supportTickets.status, status));
        if (category) conditions.push(eq(supportTickets.category, category));

        const rows = await tx
          .select({
            id: supportTickets.id,
            createdBy: supportTickets.createdBy,
            category: supportTickets.category,
            description: supportTickets.description,
            status: supportTickets.status,
            assignedTo: supportTickets.assignedTo,
            createdAt: supportTickets.createdAt,
            updatedAt: supportTickets.updatedAt,
          })
          .from(supportTickets)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(supportTickets.createdAt))
          .limit(limit)
          .offset(offset);

        const [countRow] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(supportTickets)
          .where(conditions.length > 0 ? and(...conditions) : undefined);

        return {
          items: rows.map((r) => ({
            ...r,
            createdAt: r.createdAt.toISOString(),
            updatedAt: r.updatedAt.toISOString(),
          })),
          total: Number(countRow?.total ?? 0),
          limit,
          offset,
        };
      },
    );
  }

  @Patch('support-tickets/:id')
  @ApiOperation({ summary: 'Update support ticket status/assignment (ADMIN only, audited)' })
  async updateSupportTicket(
    @CurrentUser() adminUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) ticketId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = updateTicketSchema.safeParse(rawBody);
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
          .update(supportTickets)
          .set({
            status: parsed.data.status,
            ...(parsed.data.assignedTo !== undefined ? { assignedTo: parsed.data.assignedTo } : {}),
            updatedAt: new Date(),
          })
          .where(eq(supportTickets.id, ticketId))
          .returning();

        if (!updated) throw new NotFoundException('Support ticket not found.');

        await this.auditService.recordEvent(tx, {
          actorId: adminUser.id,
          action: 'SUPPORT_TICKET_UPDATED',
          resourceType: 'support_ticket',
          resourceId: ticketId,
          metadata: {
            status: parsed.data.status,
            assignedTo: parsed.data.assignedTo ?? null,
            note: parsed.data.note ?? undefined,
          },
        });

        return {
          id: updated.id,
          status: updated.status,
          assignedTo: updated.assignedTo,
          updatedAt: updated.updatedAt.toISOString(),
        };
      },
    );
  }

  @Get('analytics/overview')
  @ApiOperation({ summary: 'Aggregate operational metrics (ADMIN only, zero individual PHI)' })
  async getAnalyticsOverview(@CurrentUser() adminUser: AuthenticatedUser) {
    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
      async (tx) => {
        const [u] = await tx.select({ count: sql<number>`count(*)::int` }).from(users);
        const [pActive] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(partners)
          .where(eq(partners.verificationStatus, 'verified'));
        const [pPending] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(partners)
          .where(eq(partners.verificationStatus, 'pending'));
        const [tOpen] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(supportTickets)
          .where(eq(supportTickets.status, 'open'));
        const [meds] = await tx.select({ count: sql<number>`count(*)::int` }).from(medicinePlans);
        const [appts] = await tx.select({ count: sql<number>`count(*)::int` }).from(appointments);
        const [docs] = await tx.select({ count: sql<number>`count(*)::int` }).from(healthDocuments);
        const [audits] = await tx.select({ count: sql<number>`count(*)::int` }).from(auditEvents);
        const [devs] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(appDevices)
          .where(isNull(appDevices.revokedAt));

        return {
          timestamp: new Date().toISOString(),
          totalUsers: Number(u?.count ?? 0),
          verifiedPartners: Number(pActive?.count ?? 0),
          pendingPartners: Number(pPending?.count ?? 0),
          openSupportTickets: Number(tOpen?.count ?? 0),
          totalMedicinePlans: Number(meds?.count ?? 0),
          totalAppointments: Number(appts?.count ?? 0),
          totalHealthDocuments: Number(docs?.count ?? 0),
          totalAuditEvents: Number(audits?.count ?? 0),
          activeDevices: Number(devs?.count ?? 0),
        };
      },
    );
  }
}
