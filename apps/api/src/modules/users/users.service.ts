import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { dailyCheckins, eq, patientProfiles, userRoles, users } from '@g-health/database';
import type {
  AccessibilityPreferences,
  AuthUserSummary,
  DailyCheckinView,
  EmergencyContact,
  OnboardingStatusResponse,
  SupportedLocale,
  UserAccountStatus,
  UserRole,
} from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async getProfile(user: AuthenticatedUser): Promise<AuthUserSummary> {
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

  async updateProfile(
    user: AuthenticatedUser,
    input: {
      fullName?: string;
      email?: string | null;
      preferredLanguage?: SupportedLocale;
      timezone?: string;
      accessibilityPreferences?: AccessibilityPreferences;
    },
  ): Promise<AuthUserSummary> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        if (input.fullName !== undefined || input.email !== undefined) {
          await tx
            .update(users)
            .set({
              ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
              ...(input.email !== undefined ? { email: input.email } : {}),
              updatedAt: new Date(),
            })
            .where(eq(users.id, user.id));
        }

        if (
          user.patientProfileId &&
          (input.preferredLanguage !== undefined ||
            input.timezone !== undefined ||
            input.accessibilityPreferences !== undefined)
        ) {
          await tx
            .update(patientProfiles)
            .set({
              ...(input.preferredLanguage !== undefined
                ? { preferredLanguage: input.preferredLanguage }
                : {}),
              ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
              ...(input.accessibilityPreferences !== undefined
                ? { accessibilityPreferences: input.accessibilityPreferences }
                : {}),
              updatedAt: new Date(),
            })
            .where(eq(patientProfiles.id, user.patientProfileId));
        }

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'PROFILE_UPDATED',
          resourceType: 'user',
          resourceId: user.id,
          metadata: { fields: Object.keys(input) },
        });

        const [updated] = await tx.select().from(users).where(eq(users.id, user.id)).limit(1);
        if (!updated) throw new NotFoundException('User not found.');

        return {
          id: updated.id,
          fullName: updated.fullName,
          phone: updated.phone,
          email: updated.email,
          status: updated.status as UserAccountStatus,
          roles: user.roles,
          onboardingCompleted: user.onboardingCompleted,
          patientProfileId: user.patientProfileId,
        };
      },
    );
  }

  async getOnboardingStatus(user: AuthenticatedUser): Promise<OnboardingStatusResponse> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [profile] = await tx
          .select()
          .from(patientProfiles)
          .where(eq(patientProfiles.userId, user.id))
          .limit(1);

        return {
          completed: Boolean(profile?.onboardingCompletedAt),
          completedAt: profile?.onboardingCompletedAt?.toISOString() ?? null,
          hasPatientProfile: Boolean(profile),
          roles: user.roles,
          profile: {
            fullName: user.fullName,
            dateOfBirth: profile?.dateOfBirth ?? null,
            preferredLanguage: (profile?.preferredLanguage as SupportedLocale) ?? 'en',
            timezone: profile?.timezone ?? 'Asia/Kolkata',
            emergencyContacts: profile?.emergencyContacts ?? [],
            accessibilityPreferences: profile?.accessibilityPreferences ?? {},
          },
        };
      },
    );
  }

  async completeOnboarding(
    user: AuthenticatedUser,
    input: {
      fullName: string;
      dateOfBirth: string;
      preferredLanguage: SupportedLocale;
      timezone: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      emergencyContactRelationship?: string;
      accessibilityPreferences?: AccessibilityPreferences;
    },
  ): Promise<OnboardingStatusResponse> {
    const emergencyContacts: EmergencyContact[] =
      input.emergencyContactName && input.emergencyContactPhone
        ? [
            {
              name: input.emergencyContactName,
              relationship: input.emergencyContactRelationship ?? 'Family',
              phone: input.emergencyContactPhone,
            },
          ]
        : [];

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const now = new Date();

        await tx
          .update(users)
          .set({ fullName: input.fullName, updatedAt: now })
          .where(eq(users.id, user.id));

        const [existingProfile] = await tx
          .select()
          .from(patientProfiles)
          .where(eq(patientProfiles.userId, user.id))
          .limit(1);

        let profileId: string;
        if (existingProfile) {
          profileId = existingProfile.id;
          await tx
            .update(patientProfiles)
            .set({
              dateOfBirth: input.dateOfBirth,
              preferredLanguage: input.preferredLanguage,
              timezone: input.timezone,
              emergencyContacts,
              accessibilityPreferences:
                input.accessibilityPreferences ?? existingProfile.accessibilityPreferences,
              onboardingCompletedAt: existingProfile.onboardingCompletedAt ?? now,
              updatedAt: now,
            })
            .where(eq(patientProfiles.id, profileId));
        } else {
          const [created] = await tx
            .insert(patientProfiles)
            .values({
              userId: user.id,
              dateOfBirth: input.dateOfBirth,
              preferredLanguage: input.preferredLanguage,
              timezone: input.timezone,
              emergencyContacts,
              accessibilityPreferences: input.accessibilityPreferences ?? {},
              onboardingCompletedAt: now,
            })
            .returning({ id: patientProfiles.id });
          if (!created) throw new Error('Failed to create patient profile.');
          profileId = created.id;
        }

        // Ensure PATIENT role exists when completing patient onboarding
        await tx
          .insert(userRoles)
          .values({ userId: user.id, role: 'PATIENT', status: 'active' })
          .onConflictDoNothing();

        const roleRows = await tx
          .select({ role: userRoles.role, status: userRoles.status })
          .from(userRoles)
          .where(eq(userRoles.userId, user.id));
        const roles = roleRows
          .filter((r) => r.status === 'active')
          .map((r) => r.role as UserRole);

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: profileId,
          action: existingProfile ? 'PATIENT_ONBOARDING_UPDATED' : 'PATIENT_ONBOARDING_COMPLETED',
          resourceType: 'patient_profile',
          resourceId: profileId,
          metadata: {
            preferredLanguage: input.preferredLanguage,
            timezone: input.timezone,
            hasEmergencyContact: emergencyContacts.length > 0,
          },
        });

        return {
          completed: true,
          completedAt: (existingProfile?.onboardingCompletedAt ?? now).toISOString(),
          hasPatientProfile: true,
          roles,
          profile: {
            fullName: input.fullName,
            dateOfBirth: input.dateOfBirth,
            preferredLanguage: input.preferredLanguage,
            timezone: input.timezone,
            emergencyContacts,
            accessibilityPreferences:
              input.accessibilityPreferences ?? existingProfile?.accessibilityPreferences ?? {},
          },
        };
      },
    );
  }

  async recordDailyCheckin(
    user: AuthenticatedUser,
    input: { status: 'pending' | 'completed' | 'missed'; scheduledAt?: string },
  ): Promise<DailyCheckinView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Complete patient onboarding before recording check-ins.');
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const now = new Date();
        const [created] = await tx
          .insert(dailyCheckins)
          .values({
            patientId: user.patientProfileId!,
            scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : now,
            completedAt: input.status === 'completed' ? now : null,
            status: input.status,
          })
          .returning();

        if (!created) throw new Error('Failed to record daily check-in.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'DAILY_CHECKIN_RECORDED',
          resourceType: 'daily_checkin',
          resourceId: created.id,
          metadata: { status: input.status },
        });

        return {
          id: created.id,
          patientId: created.patientId,
          scheduledAt: created.scheduledAt.toISOString(),
          completedAt: created.completedAt?.toISOString() ?? null,
          status: created.status as DailyCheckinView['status'],
          createdAt: created.createdAt.toISOString(),
        };
      },
    );
  }
}
