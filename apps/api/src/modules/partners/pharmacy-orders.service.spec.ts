import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PharmacyOrdersService } from './pharmacy-orders.service';

const PHARMACIST: AuthenticatedUser = {
  id: '00000000-0000-0000-0000-000000000010',
  firebaseUid: 'fb-pharm-1',
  phone: '+919000000010',
  fullName: 'Test Pharmacist',
  email: null,
  status: 'active',
  roles: ['PHARMACIST'],
  patientProfileId: null,
  onboardingCompleted: true,
};

const NON_MEMBER: AuthenticatedUser = {
  ...PHARMACIST,
  id: '00000000-0000-0000-0000-000000000099',
  roles: ['PATIENT'],
};

function makeOrderRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: '00000000-0000-0000-0000-000000000100',
    partner_id: '00000000-0000-0000-0000-000000000020',
    patient_id: '00000000-0000-0000-0000-000000000030',
    refill_request_id: null,
    prescription_id: null,
    idempotency_key: 'idem-001',
    medicine_summary: 'Paracetamol 500mg x10',
    quantity: 1,
    stock_reserved: false,
    status: 'PENDING',
    status_reason: null,
    created_by: NON_MEMBER.id,
    updated_by: NON_MEMBER.id,
    created_at: new Date('2027-01-01T00:00:00Z'),
    updated_at: new Date('2027-01-01T00:00:00Z'),
    ...overrides,
  };
}

describe('PharmacyOrdersService', () => {
  it('denies non-member access to partner orders', async () => {
    const mockTx = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const service = new PharmacyOrdersService(db as never, audit as never);

    await expect(
      service.listOrders(NON_MEMBER, '00000000-0000-0000-0000-000000000020'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns existing order on idempotent create replay without duplicating audit event', async () => {
    const existing = makeOrderRow();
    const mockTx = {
      execute: jest.fn(async () => ({ rows: [existing] })),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const service = new PharmacyOrdersService(db as never, audit as never);

    const res = await service.createOrder(NON_MEMBER, existing.partner_id, {
      patientId: existing.patient_id,
      idempotencyKey: 'idem-001',
      medicineSummary: 'Paracetamol 500mg x10',
      quantity: 1,
    });

    expect(res.idempotentReplay).toBe(true);
    expect(res.order.id).toBe(existing.id);
    expect(audit.recordEvent).not.toHaveBeenCalled();
  });

  it('reserves stock on PENDING -> ACCEPTED and rejects invalid jump PENDING -> DELIVERED', async () => {
    const pending = makeOrderRow({ status: 'PENDING', stock_reserved: false });
    const accepted = makeOrderRow({ status: 'ACCEPTED', stock_reserved: true });
    let executeCall = 0;
    const mockTx = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 'member-1' }],
          }),
        }),
      }),
      execute: jest.fn(async () => {
        executeCall += 1;
        return { rows: [executeCall === 1 ? pending : accepted] };
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const service = new PharmacyOrdersService(db as never, audit as never);

    const res = await service.transitionOrderStatus(
      PHARMACIST,
      pending.partner_id,
      pending.id,
      'ACCEPTED',
    );
    expect(res.status).toBe('ACCEPTED');
    expect(res.stockReserved).toBe(true);
    expect(audit.recordEvent).toHaveBeenCalledTimes(1);

    executeCall = 0;
    await expect(
      service.transitionOrderStatus(PHARMACIST, pending.partner_id, pending.id, 'DELIVERED'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires a >=5 char reason when rejecting an order', async () => {
    const pending = makeOrderRow({ status: 'PENDING' });
    const mockTx = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 'member-1' }],
          }),
        }),
      }),
      execute: jest.fn(async () => ({ rows: [pending] })),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const service = new PharmacyOrdersService(db as never, audit as never);

    await expect(
      service.transitionOrderStatus(PHARMACIST, pending.partner_id, pending.id, 'REJECTED', 'no'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
