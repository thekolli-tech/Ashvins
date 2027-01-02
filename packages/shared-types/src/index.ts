export type AppEnvironment = 'development' | 'staging' | 'production';

export type SupportedLocale = 'en' | 'kn' | 'te' | 'ta' | 'hi' | 'ml';

export type UserRole =
  | 'PATIENT'
  | 'GUARDIAN'
  | 'PHARMACIST'
  | 'DOCTOR'
  | 'CLINIC_STAFF'
  | 'HOSPITAL_STAFF'
  | 'LAB_STAFF'
  | 'ADMIN'
  | 'SUPER_ADMIN'
  | 'SUPPORT_AGENT'
  | 'ESCALATION_WORKER';

export type AssignableSelfRole = 'PATIENT' | 'GUARDIAN';

export type UserAccountStatus = 'active' | 'suspended' | 'deactivated';

export type ConsentPermission =
  | 'VIEW_PROFILE'
  | 'VIEW_MEDICINES'
  | 'MANAGE_REMINDERS'
  | 'VIEW_APPOINTMENTS'
  | 'VIEW_DOCUMENTS'
  | 'UPLOAD_DOCUMENTS'
  | 'VIEW_CARE_STATUS'
  | 'VIEW_EMERGENCY_PROFILE';

export type DataSourceType =
  | 'PROVIDER_ISSUED'
  | 'PATIENT_ENTERED'
  | 'AI_EXPLANATION';

export type RefillStatus =
  | 'pending'
  | 'available'
  | 'partially_available'
  | 'unavailable'
  | 'clarification_required'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export type DocumentType =
  | 'prescription'
  | 'lab_report'
  | 'scan_report'
  | 'consultation_summary'
  | 'bill'
  | 'insurance';

export type ReminderOccurrenceAction = 'taken' | 'skipped' | 'later';

export type GuardianLinkStatus = 'invited' | 'active' | 'revoked' | 'declined';

export type DevicePlatform = 'android' | 'ios' | 'web';

export interface MedicineSchedule {
  frequency: 'daily' | 'weekly' | 'custom';
  times: string[]; // HH:mm 24-hour format
  days: number[]; // 1 (Mon) through 7 (Sun)
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface AccessibilityPreferences {
  largeText?: boolean;
  highContrast?: boolean;
  voiceHints?: boolean;
}

export interface ApiHealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: AppEnvironment;
  timestamp: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  requestId?: string;
  timestamp: string;
}

export interface AuthUserSummary {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  status: UserAccountStatus;
  roles: UserRole[];
  onboardingCompleted: boolean;
  patientProfileId: string | null;
}

export interface AuthSessionResponse {
  user: AuthUserSummary;
  isNewUser: boolean;
  onboardingRequired: boolean;
}

export interface OnboardingStatusResponse {
  completed: boolean;
  completedAt: string | null;
  hasPatientProfile: boolean;
  roles: UserRole[];
  profile: {
    fullName: string;
    dateOfBirth: string | null;
    preferredLanguage: SupportedLocale;
    timezone: string;
    emergencyContacts: EmergencyContact[];
    accessibilityPreferences: AccessibilityPreferences;
  };
}

export interface GuardianInvitationView {
  id: string;
  patientId: string;
  guardianUserId: string | null;
  guardianPhone: string | null;
  relationship: string;
  status: GuardianLinkStatus;
  invitedAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  expiresAt: string | null;
}

export interface DeviceView {
  id: string;
  deviceId: string;
  platform: DevicePlatform;
  deviceName: string | null;
  appVersion: string | null;
  hasPushToken: boolean;
  lastSeenAt: string;
  revokedAt: string | null;
}

// ---- Prompt 04: Patient / Senior Care DTOs ----

export interface MedicinePlanView {
  id: string;
  patientId: string;
  medicineName: string;
  strength: string | null;
  dosageForm: string | null;
  prescribedDose: string | null;
  instructions: string | null;
  schedule: MedicineSchedule;
  prescriberName: string | null;
  prescriptionId: string | null;
  sourceType: 'PROVIDER_ISSUED' | 'PATIENT_ENTERED';
  startDate: string;
  endDate: string | null;
  timezone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CareAlertView {
  id: string;
  patientId: string;
  alertType: 'medicine' | 'appointment' | 'routine' | 'checkin' | 'refill' | 'custom';
  referenceId: string | null;
  title: string;
  safeMessage: string;
  scheduledAt: string;
  timezone: string;
  status: 'scheduled' | 'sent' | 'acknowledged' | 'missed' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'critical';
  escalationEnabled: boolean;
}

export interface ReminderOccurrenceView {
  id: string;
  alertId: string;
  scheduledAt: string;
  localTimezone: string;
  occurrenceStatus: 'pending' | 'taken' | 'skipped' | 'later' | 'missed';
  actionAt: string | null;
  actionBy: string | null;
  idempotencyKey: string;
}

export interface AppointmentView {
  id: string;
  patientId: string;
  appointmentType: string;
  title: string;
  scheduledStart: string;
  scheduledEnd: string | null;
  timezone: string;
  location: string | null;
  status: 'requested' | 'scheduled' | 'confirmed' | 'rescheduled' | 'completed' | 'cancelled' | 'missed';
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HealthDocumentView {
  id: string;
  patientId: string;
  documentType: DocumentType;
  title: string;
  description: string | null;
  mimeType: string;
  fileSize: number;
  checksumSha256: string;
  sourceType: DataSourceType;
  providerName: string | null;
  documentDate: string | null;
  uploadStatus: 'pending' | 'uploaded' | 'verified' | 'failed' | 'quarantined';
  createdAt: string;
}

export interface SignedUrlResponse {
  url: string;
  expiresInSeconds: number;
  documentId: string;
}

export interface ConsentGrantView {
  id: string;
  patientId: string;
  granteeUserId: string;
  resourceType: string;
  resourceId: string | null;
  permission: ConsentPermission;
  purpose: string;
  status: 'active' | 'revoked' | 'expired';
  grantedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface SkydiveQueryResponse {
  answer: string;
  sourceType: 'AI_EXPLANATION';
  safetyCategory:
    | 'safe_faq'
    | 'record_search'
    | 'refused_diagnosis'
    | 'refused_dosage_change'
    | 'refused_substitution'
    | 'urgent_symptom_escalation'
    | 'missing_document'
    | 'clarification_required';
  safetyRefusal: boolean;
  citations: Array<{
    sourceType: DataSourceType;
    resourceId?: string;
    label: string;
    date?: string;
  }>;
  disclaimer: string;
}

// ---- Prompt 05: Family & Guardian Care Experience DTOs ----

export type CareNoteVisibility = 'private' | 'guardians' | 'care_team';

export interface CareNoteView {
  id: string;
  patientId: string;
  authorId: string;
  note: string;
  visibility: CareNoteVisibility;
  sourceLabel: 'PATIENT_ENTERED' | 'GUARDIAN_ENTERED';
  createdAt: string;
  updatedAt: string;
}

export interface DailyCheckinView {
  id: string;
  patientId: string;
  scheduledAt: string;
  completedAt: string | null;
  status: 'pending' | 'completed' | 'missed';
  createdAt: string;
}

export interface GuardianPatientOverview {
  patientId: string;
  relationshipActive: boolean;
  permissions: {
    medicines: 'authorized' | 'not_shared';
    appointments: 'authorized' | 'not_shared';
    documents: 'authorized' | 'not_shared';
    careStatus: 'authorized' | 'not_shared';
  };
  medicines: MedicinePlanView[];
  appointments: AppointmentView[];
  documents: HealthDocumentView[];
  careNotes: CareNoteView[];
  checkins: DailyCheckinView[];
  escalationNote: string;
}

// ---- Prompt 06: Medical Store / Pharmacy Portal DTOs ----

export type PartnerType = 'pharmacy' | 'clinic' | 'hospital' | 'diagnostic_lab';
export type PartnerVerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';
export type StockAvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';

export interface PartnerView {
  id: string;
  name: string;
  partnerType: PartnerType;
  registrationNumber: string;
  verificationStatus: PartnerVerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StockRecordView {
  id: string;
  partnerId: string;
  medicineName: string;
  strength: string | null;
  packSize: string | null;
  availabilityStatus: StockAvailabilityStatus;
  quantityBand: string | null;
  lastUpdatedAt: string;
  updatedBy: string;
}

export interface RefillRequestView {
  id: string;
  patientId: string;
  medicinePlanId: string;
  pharmacyPartnerId: string | null;
  prescriptionId: string | null;
  status: RefillStatus;
  patientNote: string | null;
  requestedAt: string;
  respondedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}
