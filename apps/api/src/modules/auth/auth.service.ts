import { ForbiddenException, Injectable } from '@nestjs/common';
import { and, appDevices, eq, patientProfiles, sql, userRoles, users } from '@g-health/database';
import type {
  AssignableSelfRole,
  AuthSessionResponse,
  AuthUserSummary,
  UserAccountStatus,
  UserRole,
} from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import { DatabaseService } from '../database/database.service';
import type { AuthenticatedUser, FirebaseVerifiedIdentity } from './auth.types';

const RESERVED_WORKER_UID = 'internal-escalation-worker';
const RESERVED_WORKER_PHONE = 'system-escalation-worker';

@Injectable()
export class AuthService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Idempotently registers or signs in a user using verified Firebase claims ONLY.
   * User creation, role assignment, profile check, and immutable audit_events insert
   * execute atomically inside a SINGLE database transaction — if the audit write fails,
   * the entire registration/session mutation rolls back (fail-closed).
   */
  async createOrRefreshSession(
    identity: FirebaseVerifiedIdentity,
    requestedRole?: AssignableSelfRole,
  ): Promise<AuthSessionResponse> {
    // Defense in depth: internal service identities can NEVER authenticate interactively.
    if (
      identity.uid === RESERVED_WORKER_UID ||
      identity.phoneNumber === RESERVED_WORKER_PHONE
    ) {
      throw new ForbiddenException('Internal service identities cannot authenticate interactively.');
    }

    const db = this.dbService.getClient();
    const initialRole: AssignableSelfRole = requestedRole === 'GUARDIAN' ? 'GUARDIAN' : 'PATIENT';

    let isNewUser = false;

    const summary = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(users)
        .where(eq(users.firebaseUid, identity.uid))
        .limit(1);

      let userRow = existing;

      if (!userRow) {
        isNewUser = true;
        const [inserted] = await tx
          .insert(users)
          .values({
            firebaseUid: identity.uid,
            fullName: 'New User',
            phone: identity.phoneNumber,
            email: identity.email,
            status: 'active',
          })
          .onConflictDoNothing({ target: users.firebaseUid })
          .returning();

        if (inserted) {
          userRow = inserted;
        } else {
          // Concurrent registration race — fetch the winning row safely
          const [raced] = await tx
            .select()
            .from(users)
            .where(eq(users.firebaseUid, identity.uid))
            .limit(1);
          if (!raced) {
            throw new Error('Failed to resolve concurrent user registration.');
          }
          userRow = raced;
          isNewUser = false;
        }
      }

      if (userRow.status !== 'active') {
        throw new ForbiddenException(`User account is ${userRow.status}.`);
      }

      if (isNewUser) {
        await tx
          .insert(userRoles)
          .values({ userId: userRow.id, role: initialRole, status: 'active' })
          .onConflictDoNothing();
      }

      const roleRows = await tx
        .select({ role: userRoles.role, status: userRoles.status })
        .from(userRoles)
        .where(eq(userRoles.userId, userRow.id));

      const activeRoles = roleRows
        .filter((r) => r.status === 'active')
        .map((r) => r.role as UserRole);

      if (activeRoles.includes('ESCALATION_WORKER')) {
        throw new ForbiddenException('Internal service identities cannot authenticate interactively.');
      }

      // Set transaction-local RLS context before reading patient_profiles or writing audit_events
      await tx.execute(sql`SELECT set_config('app.user_id', ${userRow.id}, true)`);
      await tx.execute(sql`SELECT set_config('app.user_roles', ${activeRoles.join(',')}, true)`);
      await tx.execute(sql`SELECT set_config('app.partner_ids', '', true)`);
      await tx.execute(sql`SELECT set_config('app.user_phone', ${userRow.phone}, true)`);

      const [profile] = await tx
        .select({
          id: patientProfiles.id,
          onboardingCompletedAt: patientProfiles.onboardingCompletedAt,
        })
        .from(patientProfiles)
        .where(eq(patientProfiles.userId, userRow.id))
        .limit(1);

      // Fail-closed: if this audit insert fails, user creation & role assignment roll back
      await this.auditService.recordEvent(tx, {
        actorId: userRow.id,
        patientId: profile?.id ?? null,
        action: isNewUser ? 'USER_REGISTERED' : 'AUTH_SESSION_ESTABLISHED',
        resourceType: 'user',
        resourceId: userRow.id,
        metadata: {
          isNewUser,
          assignedRole: isNewUser ? initialRole : undefined,
        },
      });

      const userSummary: AuthUserSummary = {
        id: userRow.id,
        fullName: userRow.fullName,
        phone: userRow.phone,
        email: userRow.email,
        status: userRow.status as UserAccountStatus,
        roles: activeRoles,
        onboardingCompleted: Boolean(profile?.onboardingCompletedAt),
        patientProfileId: profile?.id ?? null,
      };
      return userSummary;
    });

    return {
      user: summary,
      isNewUser,
      onboardingRequired: !summary.onboardingCompleted,
    };
  }

  async logout(user: AuthenticatedUser, deviceId?: string): Promise<{ success: boolean }> {
    await this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        if (deviceId) {
          await tx
            .update(appDevices)
            .set({ revokedAt: new Date(), pushToken: null, updatedAt: new Date() })
            .where(and(eq(appDevices.userId, user.id), eq(appDevices.deviceId, deviceId)));
        }
        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'AUTH_LOGOUT',
          resourceType: 'user',
          resourceId: user.id,
          metadata: { deviceRevoked: Boolean(deviceId) },
        });
      },
    );
    return { success: true };
  }

  toSummary(user: AuthenticatedUser): AuthUserSummary {
    return {
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      email: user.email,
      status: user.status,
      roles: user.roles,
      onboardingCompleted: user.onboardingCompleted,
      patientProfileId: user.patientProfileId,
    };
  }
}
