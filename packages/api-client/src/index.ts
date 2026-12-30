import type {
  ApiHealthResponse,
  AppointmentView,
  AuthSessionResponse,
  AuthUserSummary,
  CareAlertView,
  CareNoteView,
  CareNoteVisibility,
  ConsentGrantView,
  ConsentPermission,
  DailyCheckinView,
  DevicePlatform,
  DeviceView,
  DocumentType,
  GuardianInvitationView,
  GuardianPatientOverview,
  PartnerVerificationStatus,
  PartnerView,
  RefillRequestView,
  RefillStatus,
  StockAvailabilityStatus,
  StockRecordView,
  HealthDocumentView,
  MedicinePlanView,
  MedicineSchedule,
  OnboardingStatusResponse,
  ReminderOccurrenceAction,
  ReminderOccurrenceView,
  SignedUrlResponse,
  SkydiveQueryResponse,
  SupportedLocale,
} from '@g-health/shared-types';

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken?: () => Promise<string | null> | string | null;
  onUnauthorized?: () => void;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 45_000;

export class GHealthApiClient {
  private readonly baseUrl: string;
  private readonly getAccessToken?: () => Promise<string | null> | string | null;
  private readonly onUnauthorized?: () => void;
  private readonly timeoutMs: number;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getAccessToken = config.getAccessToken;
    this.onUnauthorized = config.onUnauthorized;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = this.getAccessToken ? await this.getAccessToken() : null;
    const headers = new Headers(init?.headers);
    if (!headers.has('Content-Type') && init?.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const controller = new AbortController();
    const timer =
      this.timeoutMs > 0
        ? setTimeout(() => controller.abort(), this.timeoutMs)
        : undefined;

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: init?.signal ?? controller.signal,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`API timeout after ${this.timeoutMs}ms`, { cause: err });
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }

    if (response.status === 401 && this.onUnauthorized) {
      this.onUnauthorized();
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      throw new Error(`API ${response.status}: ${errorText || response.statusText}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  getHealth(): Promise<ApiHealthResponse> {
    return this.request<ApiHealthResponse>('/health');
  }

  createSession(requestedRole?: 'PATIENT' | 'GUARDIAN'): Promise<AuthSessionResponse> {
    return this.request<AuthSessionResponse>('/auth/session', {
      method: 'POST',
      body: JSON.stringify(requestedRole ? { requestedRole } : {}),
    });
  }

  logout(deviceId?: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify(deviceId ? { deviceId } : {}),
    });
  }

  getAuthMe(): Promise<AuthUserSummary> {
    return this.request<AuthUserSummary>('/auth/me');
  }

  getProfile(): Promise<AuthUserSummary> {
    return this.request<AuthUserSummary>('/users/me');
  }

  updateProfile(body: {
    fullName?: string;
    email?: string | null;
    preferredLanguage?: SupportedLocale;
    timezone?: string;
  }): Promise<AuthUserSummary> {
    return this.request<AuthUserSummary>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  getOnboardingStatus(): Promise<OnboardingStatusResponse> {
    return this.request<OnboardingStatusResponse>('/users/me/onboarding');
  }

  completeOnboarding(body: {
    fullName: string;
    dateOfBirth: string;
    preferredLanguage: SupportedLocale;
    timezone: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelationship?: string;
    accessibilityPreferences?: { largeText?: boolean; highContrast?: boolean; voiceHints?: boolean };
  }): Promise<OnboardingStatusResponse> {
    return this.request<OnboardingStatusResponse>('/users/me/onboarding/complete', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  createGuardianInvitation(body: {
    guardianPhone: string;
    relationship: string;
    expiresInHours?: number;
  }): Promise<GuardianInvitationView> {
    return this.request<GuardianInvitationView>('/guardians/invitations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listGuardianInvitations(): Promise<GuardianInvitationView[]> {
    return this.request<GuardianInvitationView[]>('/guardians/invitations');
  }

  acceptGuardianInvitation(invitationId: string): Promise<GuardianInvitationView> {
    return this.request<GuardianInvitationView>('/guardians/invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ invitationId }),
    });
  }

  rejectGuardianInvitation(invitationId: string): Promise<GuardianInvitationView> {
    return this.request<GuardianInvitationView>('/guardians/invitations/reject', {
      method: 'POST',
      body: JSON.stringify({ invitationId }),
    });
  }

  listGuardianRelationships(): Promise<GuardianInvitationView[]> {
    return this.request<GuardianInvitationView[]>('/guardians/relationships');
  }

  revokeGuardianRelationship(id: string): Promise<GuardianInvitationView> {
    return this.request<GuardianInvitationView>(`/guardians/relationships/${id}`, {
      method: 'DELETE',
    });
  }

  registerDevice(body: {
    deviceId: string;
    platform: DevicePlatform;
    deviceName?: string;
    appVersion?: string;
    pushToken?: string;
  }): Promise<DeviceView> {
    return this.request<DeviceView>('/devices/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listDevices(): Promise<DeviceView[]> {
    return this.request<DeviceView[]>('/devices');
  }

  revokeDevice(id: string): Promise<DeviceView> {
    return this.request<DeviceView>(`/devices/${id}`, {
      method: 'DELETE',
    });
  }

  // ---- Prompt 04: Medicines, Reminders, Appointments, Vault, Consent & Skydive ----

  listMedicinePlans(): Promise<MedicinePlanView[]> {
    return this.request<MedicinePlanView[]>('/medicines');
  }

  createMedicinePlan(body: {
    medicineName: string;
    strength?: string;
    dosageForm?: string;
    prescribedDose?: string;
    instructions?: string;
    schedule: MedicineSchedule;
    prescriberName?: string;
    sourceType?: 'PROVIDER_ISSUED' | 'PATIENT_ENTERED';
    startDate: string;
    endDate?: string | null;
    timezone?: string;
  }): Promise<MedicinePlanView> {
    return this.request<MedicinePlanView>('/medicines', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  recordReminderAction(body: {
    occurrenceId: string;
    idempotencyKey: string;
    action: ReminderOccurrenceAction;
    actionAt: string;
  }): Promise<ReminderOccurrenceView> {
    return this.request<ReminderOccurrenceView>('/medicines/occurrences/action', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listCareAlerts(): Promise<CareAlertView[]> {
    return this.request<CareAlertView[]>('/care-alerts');
  }

  listAppointments(): Promise<AppointmentView[]> {
    return this.request<AppointmentView[]>('/appointments');
  }

  createAppointment(body: {
    appointmentType: string;
    title: string;
    scheduledStart: string;
    scheduledEnd?: string | null;
    timezone?: string;
    location?: string;
    notes?: string;
  }): Promise<AppointmentView> {
    return this.request<AppointmentView>('/appointments', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  cancelAppointment(id: string): Promise<AppointmentView> {
    return this.request<AppointmentView>(`/appointments/${id}/cancel`, {
      method: 'PATCH',
    });
  }

  listHealthDocuments(): Promise<HealthDocumentView[]> {
    return this.request<HealthDocumentView[]>('/health-documents');
  }

  createHealthDocumentMetadata(body: {
    documentType: DocumentType;
    title: string;
    description?: string;
    mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
    fileSize: number;
    checksumSha256: string;
    sourceType?: 'PROVIDER_ISSUED' | 'PATIENT_ENTERED';
    providerName?: string;
    documentDate?: string;
  }): Promise<HealthDocumentView> {
    return this.request<HealthDocumentView>('/health-documents', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  getHealthDocumentUploadUrl(id: string): Promise<SignedUrlResponse> {
    return this.request<SignedUrlResponse>(`/health-documents/${id}/upload-url`, {
      method: 'POST',
    });
  }

  completeHealthDocumentUpload(id: string): Promise<HealthDocumentView> {
    return this.request<HealthDocumentView>(`/health-documents/${id}/complete`, {
      method: 'POST',
    });
  }

  getHealthDocumentDownloadUrl(id: string): Promise<SignedUrlResponse> {
    return this.request<SignedUrlResponse>(`/health-documents/${id}/download-url`);
  }

  deleteHealthDocument(id: string): Promise<{ deleted: true; id: string }> {
    return this.request<{ deleted: true; id: string }>(`/health-documents/${id}`, {
      method: 'DELETE',
    });
  }

  listConsentGrants(): Promise<ConsentGrantView[]> {
    return this.request<ConsentGrantView[]>('/consent');
  }

  createConsentGrant(body: {
    granteeUserId: string;
    resourceType: string;
    resourceId?: string | null;
    permission: ConsentPermission;
    purpose: string;
    expiresAt?: string | null;
  }): Promise<ConsentGrantView> {
    return this.request<ConsentGrantView>('/consent', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  revokeConsentGrant(id: string, reason?: string): Promise<ConsentGrantView> {
    return this.request<ConsentGrantView>(`/consent/${id}/revoke`, {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    });
  }

  askSkydive(prompt: string, locale: SupportedLocale = 'en'): Promise<SkydiveQueryResponse> {
    return this.request<SkydiveQueryResponse>('/skydive/query', {
      method: 'POST',
      body: JSON.stringify({ prompt, locale }),
    });
  }

  // ---- Prompt 05: Guardian Care Overview, Notes & Daily Check-ins ----

  getGuardianPatientOverview(patientId: string): Promise<GuardianPatientOverview> {
    return this.request<GuardianPatientOverview>(`/guardians/patients/${patientId}/overview`);
  }

  listCareNotes(patientId: string): Promise<CareNoteView[]> {
    return this.request<CareNoteView[]>(`/guardians/patients/${patientId}/notes`);
  }

  createCareNote(
    patientId: string,
    body: { note: string; visibility?: CareNoteVisibility },
  ): Promise<CareNoteView> {
    return this.request<CareNoteView>(`/guardians/patients/${patientId}/notes`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listDailyCheckins(patientId: string): Promise<DailyCheckinView[]> {
    return this.request<DailyCheckinView[]>(`/guardians/patients/${patientId}/checkins`);
  }

  recordMyDailyCheckin(body: {
    status?: 'pending' | 'completed' | 'missed';
    scheduledAt?: string;
  }): Promise<DailyCheckinView> {
    return this.request<DailyCheckinView>('/users/me/checkins', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // ---- Prompt 06: Pharmacy Portal, Stock & Refill Requests ----

  registerPharmacy(body: { name: string; registrationNumber: string }): Promise<PartnerView> {
    return this.request<PartnerView>('/partners/pharmacies', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listPartnerStock(partnerId: string): Promise<StockRecordView[]> {
    return this.request<StockRecordView[]>(`/partners/${partnerId}/stock`);
  }

  addPartnerStock(
    partnerId: string,
    body: {
      medicineName: string;
      strength?: string;
      packSize?: string;
      availabilityStatus: StockAvailabilityStatus;
      quantityBand?: string;
    },
  ): Promise<StockRecordView> {
    return this.request<StockRecordView>(`/partners/${partnerId}/stock`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listPartnerRefills(partnerId: string): Promise<RefillRequestView[]> {
    return this.request<RefillRequestView[]>(`/partners/${partnerId}/refills`);
  }

  updatePartnerRefillStatus(
    partnerId: string,
    refillId: string,
    status: RefillStatus,
  ): Promise<RefillRequestView> {
    return this.request<RefillRequestView>(`/partners/${partnerId}/refills/${refillId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  createRefillRequest(body: {
    medicinePlanId: string;
    pharmacyPartnerId?: string;
    prescriptionId?: string;
    patientNote?: string;
  }): Promise<RefillRequestView> {
    return this.request<RefillRequestView>('/medicines/refills', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  listMyRefillRequests(): Promise<RefillRequestView[]> {
    return this.request<RefillRequestView[]>('/medicines/refills');
  }

  listAdminPartners(): Promise<PartnerView[]> {
    return this.request<PartnerView[]>('/admin/partners');
  }

  verifyAdminPartner(
    id: string,
    verificationStatus: PartnerVerificationStatus,
    reason?: string,
  ): Promise<PartnerView> {
    return this.request<PartnerView>(`/admin/partners/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus, ...(reason ? { reason } : {}) }),
    });
  }
}
