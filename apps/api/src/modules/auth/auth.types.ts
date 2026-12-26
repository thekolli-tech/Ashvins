import type { UserAccountStatus, UserRole } from '@g-health/shared-types';

export interface FirebaseVerifiedIdentity {
  uid: string;
  phoneNumber: string;
  email: string | null;
  authTime: number;
  issuer: string;
  audience: string;
}

export interface AuthenticatedUser {
  id: string;
  firebaseUid: string;
  fullName: string;
  phone: string;
  email: string | null;
  status: UserAccountStatus;
  roles: UserRole[];
  patientProfileId: string | null;
  onboardingCompleted: boolean;
}

export interface AuthenticatedRequest {
  user?: AuthenticatedUser;
  firebaseIdentity?: FirebaseVerifiedIdentity;
  headers: Record<string, string | string[] | undefined>;
}
