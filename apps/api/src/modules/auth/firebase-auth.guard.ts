import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { eq, patientProfiles, userRoles, users } from '@g-health/database';
import type { UserAccountStatus, UserRole } from '@g-health/shared-types';
import { DatabaseService } from '../database/database.service';
import type { AuthenticatedRequest, AuthenticatedUser } from './auth.types';
import { ALLOW_UNREGISTERED_KEY, IS_PUBLIC_KEY } from './decorators';
import { FirebaseAdminService } from './firebase-admin.service';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly dbService: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    const rawHeader = Array.isArray(authHeader) ? authHeader[0] : authHeader;

    if (!rawHeader || !rawHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or malformed Authorization header.');
    }

    const token = rawHeader.slice('Bearer '.length).trim();
    const identity = await this.firebaseAdmin.verifyIdToken(token);
    request.firebaseIdentity = identity;

    const allowUnregistered = this.reflector.getAllAndOverride<boolean>(ALLOW_UNREGISTERED_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const db = this.dbService.getClient();
    const [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.firebaseUid, identity.uid))
      .limit(1);

    if (!dbUser) {
      if (allowUnregistered) {
        return true;
      }
      throw new UnauthorizedException('User account is not registered. Call POST /auth/session first.');
    }

    if (dbUser.status !== 'active') {
      throw new ForbiddenException(`User account is ${dbUser.status}.`);
    }

    const roleRows = await db
      .select({ role: userRoles.role, status: userRoles.status })
      .from(userRoles)
      .where(eq(userRoles.userId, dbUser.id));

    const activeRoles = roleRows
      .filter((r) => r.status === 'active')
      .map((r) => r.role as UserRole);

    const profile = await this.dbService.withRls(
      { userId: dbUser.id, userPhone: dbUser.phone, roles: activeRoles, partnerIds: [] },
      async (tx) => {
        const [p] = await tx
          .select({
            id: patientProfiles.id,
            onboardingCompletedAt: patientProfiles.onboardingCompletedAt,
          })
          .from(patientProfiles)
          .where(eq(patientProfiles.userId, dbUser.id))
          .limit(1);
        return p ?? null;
      },
    );

    const authUser: AuthenticatedUser = {
      id: dbUser.id,
      firebaseUid: dbUser.firebaseUid,
      fullName: dbUser.fullName,
      phone: dbUser.phone,
      email: dbUser.email,
      status: dbUser.status as UserAccountStatus,
      roles: activeRoles,
      patientProfileId: profile?.id ?? null,
      onboardingCompleted: Boolean(profile?.onboardingCompletedAt),
    };

    request.user = authUser;
    return true;
  }
}
