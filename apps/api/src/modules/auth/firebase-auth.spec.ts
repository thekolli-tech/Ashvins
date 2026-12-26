import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@g-health/shared-types';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { RolesGuard } from './roles.guard';
import type { FirebaseAdminService } from './firebase-admin.service';
import type { DatabaseService } from '../database/database.service';

function makeContext(headers: Record<string, string | undefined>, user?: { roles: UserRole[] }) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ headers, user }),
    }),
  } as unknown as ExecutionContext;
}

describe('FirebaseAuthGuard & RolesGuard', () => {
  it('allows explicitly @Public() endpoints without Authorization header', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(true) } as unknown as Reflector;
    const guard = new FirebaseAuthGuard(
      reflector,
      {} as FirebaseAdminService,
      {} as DatabaseService,
    );
    await expect(guard.canActivate(makeContext({}))).resolves.toBe(true);
  });

  it('rejects missing or malformed Authorization header with 401', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new FirebaseAuthGuard(
      reflector,
      {} as FirebaseAdminService,
      {} as DatabaseService,
    );
    await expect(guard.canActivate(makeContext({}))).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      guard.canActivate(makeContext({ authorization: 'Basic abc' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects invalid or expired Firebase tokens', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const firebaseAdmin = {
      verifyIdToken: jest.fn().mockRejectedValue(new UnauthorizedException('Authentication token has expired.')),
    } as unknown as FirebaseAdminService;
    const guard = new FirebaseAuthGuard(reflector, firebaseAdmin, {} as DatabaseService);

    await expect(
      guard.canActivate(makeContext({ authorization: 'Bearer expired.jwt.token' })),
    ).rejects.toThrow(/expired/);
  });

  it('enforces @Roles() server-side and rejects unauthorized role access with 403', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['ADMIN']),
    } as unknown as Reflector;
    const rolesGuard = new RolesGuard(reflector);

    expect(() =>
      rolesGuard.canActivate(makeContext({}, { roles: ['PATIENT'] })),
    ).toThrow(ForbiddenException);
    expect(() =>
      rolesGuard.canActivate(makeContext({}, { roles: ['SUPPORT_AGENT'] })),
    ).toThrow(ForbiddenException);
    expect(rolesGuard.canActivate(makeContext({}, { roles: ['ADMIN'] }))).toBe(true);
  });

  it('permits @Roles("PATIENT") only for PATIENT role', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['PATIENT']),
    } as unknown as Reflector;
    const rolesGuard = new RolesGuard(reflector);

    expect(rolesGuard.canActivate(makeContext({}, { roles: ['PATIENT'] }))).toBe(true);
    expect(() =>
      rolesGuard.canActivate(makeContext({}, { roles: ['GUARDIAN'] })),
    ).toThrow(ForbiddenException);
  });
});
