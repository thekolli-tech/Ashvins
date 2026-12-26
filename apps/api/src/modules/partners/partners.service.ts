import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  desc,
  eq,
  partnerMembers,
  partners,
  refillRequests,
  stockRecords,
} from '@g-health/database';
import type {
  PartnerType,
  PartnerVerificationStatus,
  PartnerView,
  RefillRequestView,
  RefillStatus,
  StockAvailabilityStatus,
  StockRecordView,
} from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

const ALLOWED_REFILL_TRANSITIONS: Record<RefillStatus, readonly RefillStatus[]> = {
  pending: ['available', 'partially_available', 'unavailable', 'clarification_required', 'cancelled'],
  available: ['confirmed', 'unavailable', 'cancelled'],
  partially_available: ['confirmed', 'unavailable', 'cancelled'],
  clarification_required: ['available', 'partially_available', 'unavailable', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  unavailable: [],
  completed: [],
  cancelled: [],
};

export function isValidRefillTransition(from: RefillStatus, to: RefillStatus): boolean {
  return ALLOWED_REFILL_TRANSITIONS[from]?.includes(to) ?? false;
}

function toPartnerView(row: typeof partners.$inferSelect): PartnerView {
  return {
    id: row.id,
    name: row.name,
    partnerType: row.partnerType as PartnerType,
    registrationNumber: row.registrationNumber,
    verificationStatus: row.verificationStatus as PartnerVerificationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toStockView(row: typeof stockRecords.$inferSelect): StockRecordView {
  return {
    id: row.id,
    partnerId: row.partnerId,
    medicineName: row.medicineName,
    strength: row.strength,
    packSize: row.packSize,
    availabilityStatus: row.availabilityStatus as StockAvailabilityStatus,
    quantityBand: row.quantityBand,
    lastUpdatedAt: row.lastUpdatedAt.toISOString(),
    updatedBy: row.updatedBy,
  };
}

function toRefillView(row: typeof refillRequests.$inferSelect): RefillRequestView {
  return {
    id: row.id,
    patientId: row.patientId,
    medicinePlanId: row.medicinePlanId,
    pharmacyPartnerId: row.pharmacyPartnerId,
    prescriptionId: row.prescriptionId,
    status: row.status as RefillStatus,
    patientNote: row.patientNote,
    requestedAt: row.requestedAt.toISOString(),
    respondedAt: row.respondedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class PartnersService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async registerPharmacy(
    user: AuthenticatedUser,
    input: { name: string; registrationNumber: string },
  ): Promise<PartnerView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const existing = await tx
          .select({ id: partners.id })
          .from(partners)
          .where(
            and(
              eq(partners.partnerType, 'pharmacy'),
              eq(partners.registrationNumber, input.registrationNumber),
            ),
          )
          .limit(1);

        if (existing.length > 0) {
          throw new ConflictException(
            'A pharmacy with this registration number is already submitted.',
          );
        }

        const [created] = await tx
          .insert(partners)
          .values({
            name: input.name,
            partnerType: 'pharmacy',
            registrationNumber: input.registrationNumber,
            // Never claim verified status automatically on self-registration
            verificationStatus: 'pending',
          })
          .returning();

        if (!created) throw new Error('Failed to register pharmacy.');

        await tx.insert(partnerMembers).values({
          partnerId: created.id,
          userId: user.id,
          partnerRole: 'owner',
          status: 'active',
        });

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PHARMACY_REGISTERED',
          resourceType: 'partner',
          resourceId: created.id,
          metadata: { verificationStatus: 'pending' },
        });

        return toPartnerView(created);
      },
    );
  }

  async listStock(user: AuthenticatedUser, partnerId: string): Promise<StockRecordView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(stockRecords)
          .where(eq(stockRecords.partnerId, partnerId))
          .orderBy(desc(stockRecords.lastUpdatedAt));
        return rows.map(toStockView);
      },
    );
  }

  async addStock(
    user: AuthenticatedUser,
    partnerId: string,
    input: {
      medicineName: string;
      strength?: string;
      packSize?: string;
      availabilityStatus: StockAvailabilityStatus;
      quantityBand?: string;
    },
  ): Promise<StockRecordView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        const [member] = await tx
          .select({ id: partnerMembers.id })
          .from(partnerMembers)
          .where(
            and(
              eq(partnerMembers.partnerId, partnerId),
              eq(partnerMembers.userId, user.id),
              eq(partnerMembers.status, 'active'),
            ),
          )
          .limit(1);

        if (!member) {
          throw new ForbiddenException('Active pharmacy membership required.');
        }

        const [created] = await tx
          .insert(stockRecords)
          .values({
            partnerId,
            medicineName: input.medicineName,
            strength: input.strength ?? null,
            packSize: input.packSize ?? null,
            availabilityStatus: input.availabilityStatus,
            quantityBand: input.quantityBand ?? null,
            lastUpdatedAt: new Date(),
            updatedBy: user.id,
          })
          .returning();

        if (!created) throw new Error('Failed to create stock record.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'STOCK_RECORD_CREATED',
          resourceType: 'stock_record',
          resourceId: created.id,
          metadata: { partnerId, availabilityStatus: input.availabilityStatus },
        });

        return toStockView(created);
      },
    );
  }

  async listPartnerRefills(
    user: AuthenticatedUser,
    partnerId: string,
  ): Promise<RefillRequestView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(refillRequests)
          .where(eq(refillRequests.pharmacyPartnerId, partnerId))
          .orderBy(desc(refillRequests.requestedAt));
        return rows.map(toRefillView);
      },
    );
  }

  async updateRefillStatus(
    user: AuthenticatedUser,
    partnerId: string,
    refillId: string,
    nextStatus: RefillStatus,
  ): Promise<RefillRequestView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(refillRequests)
          .where(
            and(
              eq(refillRequests.id, refillId),
              eq(refillRequests.pharmacyPartnerId, partnerId),
            ),
          )
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Refill request not found for this pharmacy.');
        }

        const currentStatus = existing.status as RefillStatus;
        if (currentStatus === 'completed' && nextStatus === 'completed') {
          throw new ConflictException('Refill request is already fulfilled.');
        }
        if (!isValidRefillTransition(currentStatus, nextStatus)) {
          throw new BadRequestException(
            `Invalid refill transition from '${currentStatus}' to '${nextStatus}'.`,
          );
        }

        const now = new Date();
        const [updated] = await tx
          .update(refillRequests)
          .set({
            status: nextStatus,
            respondedAt: existing.respondedAt ?? now,
            completedAt: nextStatus === 'completed' ? now : existing.completedAt,
            updatedAt: now,
          })
          .where(eq(refillRequests.id, refillId))
          .returning();

        if (!updated) throw new Error('Failed to update refill request.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: updated.patientId,
          action: 'REFILL_STATUS_UPDATED',
          resourceType: 'refill_request',
          resourceId: updated.id,
          metadata: { from: currentStatus, to: nextStatus, partnerId },
        });

        return toRefillView(updated);
      },
    );
  }
}
