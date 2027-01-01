import { ForbiddenException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { DatabaseService } from '../database/database.service';
import { AuthService } from './auth.service';

describe('AuthService — ESCALATION_WORKER interactive login block', () => {
  const fakeDb = { getClient: jest.fn() } as unknown as DatabaseService;
  const fakeAudit = { recordEvent: jest.fn() } as unknown as AuditService;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects reserved internal-escalation-worker firebase UID before touching DB', async () => {
    const svc = new AuthService(fakeDb, fakeAudit);
    await expect(
      svc.createOrRefreshSession({
        uid: 'internal-escalation-worker',
        phoneNumber: '+919999999999',
        email: null,
        authTime: 1700000000,
        issuer: 'https://securetoken.google.com/jiya-one',
        audience: 'jiya-one',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(fakeDb.getClient).not.toHaveBeenCalled();
  });

  it('rejects reserved system-escalation-worker phone sentinel before touching DB', async () => {
    const svc = new AuthService(fakeDb, fakeAudit);
    await expect(
      svc.createOrRefreshSession({
        uid: 'some-real-firebase-uid',
        phoneNumber: 'system-escalation-worker',
        email: null,
        authTime: 1700000000,
        issuer: 'https://securetoken.google.com/jiya-one',
        audience: 'jiya-one',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(fakeDb.getClient).not.toHaveBeenCalled();
  });

  it('rejects any existing DB user holding the ESCALATION_WORKER role', async () => {
    const tx = {
      select: jest
        .fn()
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                { id: 'worker-uuid', status: 'active', phone: 'system-escalation-worker' },
              ]),
            }),
          }),
        })
        .mockReturnValueOnce({
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([{ role: 'ESCALATION_WORKER', status: 'active' }]),
          }),
        }),
    };
    const dbMock = {
      getClient: jest.fn().mockReturnValue({
        transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) => fn(tx)),
      }),
    } as unknown as DatabaseService;

    const svc = new AuthService(dbMock, fakeAudit);
    await expect(
      svc.createOrRefreshSession({
        uid: 'spoofed-uid',
        phoneNumber: '+919876543210',
        email: null,
        authTime: 1700000000,
        issuer: 'https://securetoken.google.com/jiya-one',
        audience: 'jiya-one',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(fakeAudit.recordEvent).not.toHaveBeenCalled();
  });
});
