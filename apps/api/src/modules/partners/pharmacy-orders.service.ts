import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, auditEvents, desc, eq, partnerMembers, sql } from '@g-health/database';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import {
  assertValidOrderTransition,
  shouldReleaseStock,
  shouldReserveStock,
  type PharmacyOrderStatus,
} from './pharmacy-order-state';

export interface PharmacyOrderView {
  id: string;
  partnerId: string;
  patientId: string;
  refillRequestId: string | null;
  prescriptionId: string | null;
  idempotencyKey: string;
  medicineSummary: string;
  quantity: number;
  stockReserved: boolean;
  status: PharmacyOrderStatus;
  statusReason: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface RawOrderRow {
  id: string;
  partner_id: string;
  patient_id: string;
  refill_request_id: string | null;
  prescription_id: string | null;
  idempotency_key: string;
  medicine_summary: string;
  quantity: number;
  stock_reserved: boolean;
  status: string;
  status_reason: string | null;
  created_by: string;
  updated_by: string;
  created_at: Date | string;
  updated_at: Date | string;
}

function toOrderView(row: RawOrderRow): PharmacyOrderView {
  return {
    id: row.id,
    partnerId: row.partner_id,
    patientId: row.patient_id,
    refillRequestId: row.refill_request_id,
    prescriptionId: row.prescription_id,
    idempotencyKey: row.idempotency_key,
    medicineSummary: row.medicine_summary,
    quantity: Number(row.quantity),
    stockReserved: Boolean(row.stock_reserved),
    status: row.status as PharmacyOrderStatus,
    statusReason: row.status_reason,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

function getRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray((result as { rows: unknown[] }).rows)) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

@Injectable()
export class PharmacyOrdersService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  private async assertActivePartnerMember(
    tx: Parameters<Parameters<DatabaseService['withRls']>[1]>[0],
    user: AuthenticatedUser,
    partnerId: string,
  ): Promise<void> {
    if (user.roles.includes('ADMIN')) return;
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
      throw new ForbiddenException('Active pharmacy membership is required for this operation.');
    }
  }

  async listOrders(
    user: AuthenticatedUser,
    partnerId: string,
    statusFilter?: PharmacyOrderStatus,
  ): Promise<PharmacyOrderView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertActivePartnerMember(tx, user, partnerId);
        const query = statusFilter
          ? sql`SELECT * FROM pharmacy_orders WHERE partner_id = ${partnerId}::uuid AND status = ${statusFilter} ORDER BY created_at DESC LIMIT 100`
          : sql`SELECT * FROM pharmacy_orders WHERE partner_id = ${partnerId}::uuid ORDER BY created_at DESC LIMIT 100`;
        const res = await tx.execute(query);
        return getRows<RawOrderRow>(res).map(toOrderView);
      },
    );
  }

  async getOrder(
    user: AuthenticatedUser,
    partnerId: string,
    orderId: string,
  ): Promise<PharmacyOrderView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertActivePartnerMember(tx, user, partnerId);
        const res = await tx.execute(
          sql`SELECT * FROM pharmacy_orders WHERE id = ${orderId}::uuid AND partner_id = ${partnerId}::uuid LIMIT 1`,
        );
        const row = getRows<RawOrderRow>(res)[0];
        if (!row) {
          throw new NotFoundException('Pharmacy order not found.');
        }
        return toOrderView(row);
      },
    );
  }

  async createOrder(
    user: AuthenticatedUser,
    partnerId: string,
    input: {
      patientId: string;
      idempotencyKey: string;
      medicineSummary: string;
      quantity: number;
      refillRequestId?: string;
      prescriptionId?: string;
    },
  ): Promise<{ order: PharmacyOrderView; idempotentReplay: boolean }> {
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      throw new BadRequestException('Order quantity must be a positive integer.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        // Idempotent replay check before insert
        const existingRes = await tx.execute(
          sql`SELECT * FROM pharmacy_orders WHERE partner_id = ${partnerId}::uuid AND idempotency_key = ${input.idempotencyKey} LIMIT 1`,
        );
        const existing = getRows<RawOrderRow>(existingRes)[0];
        if (existing) {
          return { order: toOrderView(existing), idempotentReplay: true };
        }

        const insertRes = await tx.execute(
          sql`
            INSERT INTO pharmacy_orders (
              partner_id, patient_id, refill_request_id, prescription_id,
              idempotency_key, medicine_summary, quantity, stock_reserved,
              status, created_by, updated_by
            ) VALUES (
              ${partnerId}::uuid,
              ${input.patientId}::uuid,
              ${input.refillRequestId ?? null}::uuid,
              ${input.prescriptionId ?? null}::uuid,
              ${input.idempotencyKey},
              ${input.medicineSummary},
              ${input.quantity},
              false,
              'PENDING',
              ${user.id}::uuid,
              ${user.id}::uuid
            )
            ON CONFLICT (partner_id, idempotency_key) DO NOTHING
            RETURNING *
          `,
        );
        const inserted = getRows<RawOrderRow>(insertRes)[0];
        if (!inserted) {
          // Concurrent duplicate request won the unique constraint
          const replayRes = await tx.execute(
            sql`SELECT * FROM pharmacy_orders WHERE partner_id = ${partnerId}::uuid AND idempotency_key = ${input.idempotencyKey} LIMIT 1`,
          );
          const replay = getRows<RawOrderRow>(replayRes)[0];
          if (!replay) {
            throw new ConflictException('Order creation conflicted and could not be reloaded.');
          }
          return { order: toOrderView(replay), idempotentReplay: true };
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: inserted.patient_id,
          action: 'PHARMACY_ORDER_CREATED',
          resourceType: 'pharmacy_order',
          resourceId: inserted.id,
          metadata: { partnerId, status: 'PENDING', quantity: input.quantity },
        });

        return { order: toOrderView(inserted), idempotentReplay: false };
      },
    );
  }

  async transitionOrderStatus(
    user: AuthenticatedUser,
    partnerId: string,
    orderId: string,
    nextStatus: PharmacyOrderStatus,
    reason?: string,
  ): Promise<PharmacyOrderView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertActivePartnerMember(tx, user, partnerId);

        // Lock row to prevent concurrent state races / double reservation
        const lockRes = await tx.execute(
          sql`SELECT * FROM pharmacy_orders WHERE id = ${orderId}::uuid AND partner_id = ${partnerId}::uuid FOR UPDATE`,
        );
        const existing = getRows<RawOrderRow>(lockRes)[0];
        if (!existing) {
          throw new NotFoundException('Pharmacy order not found.');
        }

        const currentStatus = existing.status as PharmacyOrderStatus;
        if (currentStatus === nextStatus) {
          return toOrderView(existing); // idempotent same-state retry
        }

        assertValidOrderTransition(currentStatus, nextStatus);

        if (nextStatus === 'REJECTED' && (!reason || reason.trim().length < 5)) {
          throw new BadRequestException('A rejection reason (at least 5 characters) is required.');
        }

        const reserve = shouldReserveStock(currentStatus, nextStatus);
        const release = shouldReleaseStock(currentStatus, nextStatus, Boolean(existing.stock_reserved));
        const nextStockReserved = reserve
          ? true
          : release
            ? false
            : Boolean(existing.stock_reserved);

        const updateRes = await tx.execute(
          sql`
            UPDATE pharmacy_orders
            SET
              status = ${nextStatus},
              stock_reserved = ${nextStockReserved},
              status_reason = ${reason ?? existing.status_reason},
              updated_by = ${user.id}::uuid,
              updated_at = now()
            WHERE id = ${orderId}::uuid
              AND partner_id = ${partnerId}::uuid
              AND status = ${currentStatus}
            RETURNING *
          `,
        );
        const updated = getRows<RawOrderRow>(updateRes)[0];
        if (!updated) {
          throw new ConflictException('Order status was modified concurrently. Please retry.');
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: updated.patient_id,
          action: 'PHARMACY_ORDER_STATUS_UPDATED',
          resourceType: 'pharmacy_order',
          resourceId: updated.id,
          metadata: {
            partnerId,
            from: currentStatus,
            to: nextStatus,
            stockReserved: nextStockReserved,
            ...(reason ? { reason } : {}),
          },
        });

        return toOrderView(updated);
      },
    );
  }

  async getOrderHistory(
    user: AuthenticatedUser,
    partnerId: string,
    orderId: string,
  ) {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertActivePartnerMember(tx, user, partnerId);
        const existsRes = await tx.execute(
          sql`SELECT id FROM pharmacy_orders WHERE id = ${orderId}::uuid AND partner_id = ${partnerId}::uuid LIMIT 1`,
        );
        if (getRows<{ id: string }>(existsRes).length === 0) {
          throw new NotFoundException('Pharmacy order not found.');
        }

        const events = await tx
          .select({
            id: auditEvents.id,
            actorId: auditEvents.actorId,
            action: auditEvents.action,
            timestamp: auditEvents.timestamp,
            metadata: auditEvents.metadata,
          })
          .from(auditEvents)
          .where(
            and(
              eq(auditEvents.resourceType, 'pharmacy_order'),
              eq(auditEvents.resourceId, orderId),
            ),
          )
          .orderBy(desc(auditEvents.timestamp));

        return events.map((e) => ({
          id: e.id,
          actorId: e.actorId,
          action: e.action,
          timestamp: e.timestamp.toISOString(),
          metadata: e.metadata ?? {},
        }));
      },
    );
  }
}
