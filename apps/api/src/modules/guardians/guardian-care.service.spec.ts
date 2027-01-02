import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import {
  evaluatePermissionStatus,
  GuardianCareService,
  MISSED_REMINDER_NOTE,
} from './guardian-care.service';

describe('GuardianCareService permission helpers', () => {
  const now = new Date('2026-12-26T10:00:00Z');

  it('authorizes only active, unexpired matching consent grants', () => {
    expect(
      evaluatePermissionStatus(
        [{ permission: 'VIEW_MEDICINES', status: 'active', expiresAt: null }],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('authorized');

    expect(
      evaluatePermissionStatus(
        [
          {
            permission: 'VIEW_MEDICINES',
            status: 'active',
            expiresAt: new Date('2026-12-26T09:00:00Z'),
          },
        ],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('not_shared');

    expect(
      evaluatePermissionStatus(
        [{ permission: 'VIEW_MEDICINES', status: 'revoked', expiresAt: null }],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('not_shared');

    expect(
      evaluatePermissionStatus(
        [{ permission: 'VIEW_APPOINTMENTS', status: 'active', expiresAt: null }],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('not_shared');
  });

  it('states clearly that a missed reminder is not proof medication was not taken', () => {
    expect(MISSED_REMINDER_NOTE).toMatch(/not proof that medication was not taken/i);
  });
});

describe('GuardianCareService.deletePatientMedicineReminder', () => {
  const GUARDIAN: AuthenticatedUser = {
    id: '00000000-0000-0000-0000-000000000020',
    firebaseUid: 'fb-guard-1',
    fullName: 'Family Member',
    phone: '+919000000020',
    email: null,
    status: 'active',
    roles: ['GUARDIAN'],
    patientProfileId: null,
    onboardingCompleted: true,
  };

  function makeSelectMock(results: unknown[]) {
    let idx = 0;
    return jest.fn(() => {
      const current = results[idx++];
      return {
        from: () => ({
          where: () => ({
            limit: async () => current,
            then: (resolve: (v: unknown) => void) => resolve(current),
          }),
        }),
      };
    });
  }

  it('rejects when no active guardian relationship exists', async () => {
    const mockTx = { select: makeSelectMock([[]]) };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const svc = new GuardianCareService(db as never, audit as never);

    await expect(
      svc.deletePatientMedicineReminder(GUARDIAN, 'pat-1', 'med-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects when patient has not granted MANAGE_REMINDERS consent', async () => {
    const mockTx = {
      select: makeSelectMock([
        [{ id: 'link-1' }],
        [{ permission: 'VIEW_MEDICINES', status: 'active', expiresAt: null }],
      ]),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const svc = new GuardianCareService(db as never, audit as never);

    await expect(
      svc.deletePatientMedicineReminder(GUARDIAN, 'pat-1', 'med-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(audit.recordEvent).not.toHaveBeenCalled();
  });

  it('deletes reminder and records immutable audit event when authorized', async () => {
    const mockTx = {
      select: makeSelectMock([
        [{ id: 'link-1' }],
        [{ permission: 'MANAGE_REMINDERS', status: 'active', expiresAt: null }],
      ]),
      delete: () => ({
        where: () => ({
          returning: async () => [{ id: 'med-1', medicineName: 'Vitamin D' }],
        }),
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const svc = new GuardianCareService(db as never, audit as never);

    const res = await svc.deletePatientMedicineReminder(GUARDIAN, 'pat-1', 'med-1');
    expect(res).toEqual({ deleted: true, medicinePlanId: 'med-1', patientId: 'pat-1' });
    expect(audit.recordEvent).toHaveBeenCalledWith(
      mockTx,
      expect.objectContaining({
        action: 'GUARDIAN_MEDICINE_REMINDER_DELETED',
        resourceId: 'med-1',
        patientId: 'pat-1',
      }),
    );
  });

  it('throws NotFoundException if reminder does not belong to patient', async () => {
    const mockTx = {
      select: makeSelectMock([
        [{ id: 'link-1' }],
        [{ permission: 'MANAGE_REMINDERS', status: 'active', expiresAt: null }],
      ]),
      delete: () => ({
        where: () => ({
          returning: async () => [],
        }),
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const svc = new GuardianCareService(db as never, audit as never);

    await expect(
      svc.deletePatientMedicineReminder(GUARDIAN, 'pat-1', 'med-missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.recordEvent).not.toHaveBeenCalled();
  });
});
