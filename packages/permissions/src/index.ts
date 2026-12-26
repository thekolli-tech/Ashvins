import type { ConsentPermission, UserRole } from '@g-health/shared-types';

export const USER_ROLES: readonly UserRole[] = [
  'PATIENT',
  'GUARDIAN',
  'PHARMACIST',
  'DOCTOR',
  'CLINIC_STAFF',
  'HOSPITAL_STAFF',
  'LAB_STAFF',
  'ADMIN',
  'SUPPORT_AGENT',
] as const;

export const CONSENT_PERMISSIONS: readonly ConsentPermission[] = [
  'VIEW_PROFILE',
  'VIEW_MEDICINES',
  'MANAGE_REMINDERS',
  'VIEW_APPOINTMENTS',
  'VIEW_DOCUMENTS',
  'UPLOAD_DOCUMENTS',
  'VIEW_CARE_STATUS',
  'VIEW_EMERGENCY_PROFILE',
] as const;

export interface ActiveConsentGrant {
  patientId: string;
  granteeUserId: string;
  permission: ConsentPermission;
  resourceType: string;
  resourceId: string | null;
  status: 'active' | 'revoked' | 'expired';
  expiresAt: Date | null;
}

/**
 * Pure policy helper: checks if an active, unexpired consent grant permits
 * an action on a specific patient resource. Guardians never receive implicit access.
 */
export function hasActiveConsent(
  grants: readonly ActiveConsentGrant[],
  params: {
    patientId: string;
    granteeUserId: string;
    permission: ConsentPermission;
    resourceType: string;
    resourceId?: string | null;
    now?: Date;
  },
): boolean {
  const now = params.now ?? new Date();
  return grants.some((grant) => {
    if (grant.status !== 'active') return false;
    if (grant.expiresAt && grant.expiresAt <= now) return false;
    if (grant.patientId !== params.patientId) return false;
    if (grant.granteeUserId !== params.granteeUserId) return false;
    if (grant.permission !== params.permission) return false;
    if (grant.resourceType !== params.resourceType) return false;
    if (grant.resourceId !== null && grant.resourceId !== (params.resourceId ?? null)) {
      return false;
    }
    return true;
  });
}

export function isStaffRole(role: UserRole): boolean {
  return role === 'ADMIN' || role === 'SUPPORT_AGENT';
}
