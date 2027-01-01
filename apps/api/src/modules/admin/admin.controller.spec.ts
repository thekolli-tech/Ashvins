import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ROLES_KEY } from '../auth/decorators';
import type { DatabaseService } from '../database/database.service';
import { AdminController } from './admin.controller';

const ADMIN_USER: AuthenticatedUser = {
  id: '10000000-0000-4000-8000-000000000001',
  firebaseUid: 'admin-uid',
  fullName: 'Admin Tester',
  phone: '+917013010045',
  email: null,
  status: 'active',
  roles: ['ADMIN'],
  onboardingCompleted: true,
  patientProfileId: null,
};

describe('AdminController (M6 live operations & RBAC)', () => {
  it('enforces @Roles("ADMIN") at controller level', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, AdminController) as string[];
    expect(roles).toEqual(['ADMIN']);
  });

  it('rejects invalid pagination and query filters', async () => {
    const db = { withRls: jest.fn() } as unknown as DatabaseService;
    const audit = { recordEvent: jest.fn() } as unknown as AuditService;
    const ctrl = new AdminController(db, audit);

    await expect(ctrl.listUsers(ADMIN_USER, { limit: '100' })).rejects.toThrow(BadRequestException);
    await expect(ctrl.listAuditEvents(ADMIN_USER, { offset: '-1' })).rejects.toThrow(BadRequestException);
    await expect(ctrl.listSupportTickets(ADMIN_USER, { status: 'invalid' })).rejects.toThrow(BadRequestException);
    expect(db.withRls).not.toHaveBeenCalled();
  });

  it('redacts sensitive metadata keys in read-only audit events', async () => {
    const tx = {
      select: jest
        .fn()
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              orderBy: jest.fn().mockReturnValue({
                limit: jest.fn().mockReturnValue({
                  offset: jest.fn().mockResolvedValue([
                    {
                      id: 'ev-1',
                      actorId: ADMIN_USER.id,
                      action: 'AUTH_SESSION',
                      resourceType: 'user',
                      resourceId: ADMIN_USER.id,
                      timestamp: new Date('2027-01-01T00:00:00Z'),
                      metadata: { token: 'super-secret', note: 'ok' },
                    },
                  ]),
                }),
              }),
            }),
          }),
        })
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([{ total: 1 }]),
          }),
        }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;
    const audit = { recordEvent: jest.fn() } as unknown as AuditService;
    const ctrl = new AdminController(db, audit);

    const res = await ctrl.listAuditEvents(ADMIN_USER, { limit: '10', offset: '0' });
    expect(res.total).toBe(1);
    expect(res.items[0]?.metadata).toEqual({ token: '[REDACTED]', note: 'ok' });
  });

  it('throws NotFoundException when updating a missing support ticket', async () => {
    const tx = {
      update: jest.fn().mockReturnValue({
        set: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([]),
          }),
        }),
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(tx)) } as unknown as DatabaseService;
    const audit = { recordEvent: jest.fn() } as unknown as AuditService;
    const ctrl = new AdminController(db, audit);

    await expect(
      ctrl.updateSupportTicket(ADMIN_USER, '20000000-0000-4000-8000-000000000001', {
        status: 'in_progress',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(audit.recordEvent).not.toHaveBeenCalled();
  });
});
