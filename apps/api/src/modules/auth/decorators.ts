import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserRole } from '@g-health/shared-types';
import type { AuthenticatedRequest, AuthenticatedUser, FirebaseVerifiedIdentity } from './auth.types';

export const IS_PUBLIC_KEY = 'ghealth:isPublic';
export const ROLES_KEY = 'ghealth:roles';
export const ALLOW_UNREGISTERED_KEY = 'ghealth:allowUnregistered';

/** Explicitly marks an endpoint as public (no Firebase ID token required). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Allows a verified Firebase identity to access an endpoint even if their DB user
 * record does not yet exist (used strictly for POST /auth/session registration).
 */
export const AllowUnregistered = () => SetMetadata(ALLOW_UNREGISTERED_KEY, true);

/** Restricts access to users holding at least one of the specified server-resolved roles. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.user;
  },
);

export const CurrentFirebaseIdentity = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): FirebaseVerifiedIdentity | undefined => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.firebaseIdentity;
  },
);
