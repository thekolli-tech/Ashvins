import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const supportedLocaleSchema = z.enum(['en', 'kn', 'te', 'ta', 'hi', 'ml']);

export const e164PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Phone number must be in E.164 format (e.g. +919876543210)');

export const indianLocalPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit OTP');

export const ianaTimezoneSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .refine(
    (tz) => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Invalid IANA timezone identifier' },
  );

export const medicineScheduleSchema = z.object({
  frequency: z.enum(['daily', 'weekly', 'custom']),
  times: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm format'))
    .min(1),
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
});

export const consentPermissionSchema = z.enum([
  'VIEW_PROFILE',
  'VIEW_MEDICINES',
  'MANAGE_REMINDERS',
  'VIEW_APPOINTMENTS',
  'VIEW_DOCUMENTS',
  'UPLOAD_DOCUMENTS',
  'VIEW_CARE_STATUS',
  'VIEW_EMERGENCY_PROFILE',
]);

export const reminderOccurrenceActionSchema = z.object({
  occurrenceId: uuidSchema,
  idempotencyKey: z.string().min(8).max(128),
  action: z.enum(['taken', 'skipped', 'later']),
  actionAt: z.string().datetime(),
});

export const lockScreenSafeNotificationSchema = z.object({
  title: z.literal('Jiya One'),
  body: z.literal('You have a scheduled reminder. Open Jiya One to view the details.'),
});

// ---- Auth & Profile Validation ----

export const createSessionSchema = z
  .object({
    requestedRole: z.enum(['PATIENT', 'GUARDIAN']).optional(),
  })
  .strict()
  .optional();

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  relationship: z.string().trim().min(1).max(60),
  phone: e164PhoneSchema,
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(255).optional(),
    email: z.string().trim().email().max(255).nullable().optional(),
    preferredLanguage: supportedLocaleSchema.optional(),
    timezone: ianaTimezoneSchema.optional(),
    accessibilityPreferences: z
      .object({
        largeText: z.boolean().optional(),
        highContrast: z.boolean().optional(),
        voiceHints: z.boolean().optional(),
      })
      .optional(),
  })
  .strict();

export const completeOnboardingSchema = z
  .object({
    fullName: z.string().trim().min(2).max(255),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date format')
      .refine((d) => !Number.isNaN(Date.parse(d)) && Date.parse(d) <= Date.now(), {
        message: 'Date of birth must be a valid past date',
      }),
    preferredLanguage: supportedLocaleSchema.default('en'),
    timezone: ianaTimezoneSchema.default('Asia/Kolkata'),
    emergencyContactName: z.string().trim().min(1).max(120).optional(),
    emergencyContactPhone: e164PhoneSchema.optional(),
    emergencyContactRelationship: z.string().trim().min(1).max(60).optional(),
    accessibilityPreferences: z
      .object({
        largeText: z.boolean().optional(),
        highContrast: z.boolean().optional(),
        voiceHints: z.boolean().optional(),
      })
      .optional(),
  })
  .strict();

// ---- Guardian Invitations ----

export const createGuardianInvitationSchema = z
  .object({
    guardianPhone: e164PhoneSchema,
    relationship: z.string().trim().min(2).max(60),
    expiresInHours: z.number().int().min(1).max(168).default(72),
  })
  .strict();

export const respondGuardianInvitationSchema = z
  .object({
    invitationId: uuidSchema,
  })
  .strict();

// ---- Device Registration ----

export const registerDeviceSchema = z
  .object({
    deviceId: z.string().trim().min(4).max(128),
    platform: z.enum(['android', 'ios', 'web']),
    deviceName: z.string().trim().max(120).optional(),
    appVersion: z.string().trim().max(40).optional(),
    pushToken: z.string().trim().max(4096).optional(),
  })
  .strict();

// ---- Prompt 04: Medicines, Appointments, Health Vault, Consent & Skydive ----

export const createMedicinePlanSchema = z
  .object({
    medicineName: z.string().trim().min(1).max(255),
    strength: z.string().trim().max(100).optional(),
    dosageForm: z.string().trim().max(100).optional(),
    prescribedDose: z.string().trim().max(255).optional(),
    instructions: z.string().trim().max(1000).optional(),
    schedule: medicineScheduleSchema,
    prescriberName: z.string().trim().max(255).optional(),
    prescriptionId: uuidSchema.optional(),
    sourceType: z.enum(['PROVIDER_ISSUED', 'PATIENT_ENTERED']).default('PATIENT_ENTERED'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
      .nullable()
      .optional(),
    timezone: ianaTimezoneSchema.default('Asia/Kolkata'),
  })
  .strict()
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    message: 'endDate must be on or after startDate',
  });

export const createAppointmentSchema = z
  .object({
    appointmentType: z.string().trim().min(2).max(50),
    title: z.string().trim().min(2).max(255),
    scheduledStart: z.string().datetime(),
    scheduledEnd: z.string().datetime().nullable().optional(),
    timezone: ianaTimezoneSchema.default('Asia/Kolkata'),
    location: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine(
    (d) => !d.scheduledEnd || Date.parse(d.scheduledEnd) > Date.parse(d.scheduledStart),
    { message: 'scheduledEnd must be after scheduledStart' },
  );

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_HEALTH_DOCUMENT_BYTES = 15 * 1024 * 1024; // 15 MB

export const createHealthDocumentSchema = z
  .object({
    documentType: z.enum([
      'prescription',
      'lab_report',
      'scan_report',
      'consultation_summary',
      'bill',
      'insurance',
    ]),
    title: z.string().trim().min(2).max(255),
    description: z.string().trim().max(1000).optional(),
    mimeType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES),
    fileSize: z.number().int().min(1).max(MAX_HEALTH_DOCUMENT_BYTES),
    checksumSha256: z.string().regex(/^[a-fA-F0-9]{64}$/, 'Invalid SHA-256 checksum'),
    sourceType: z.enum(['PROVIDER_ISSUED', 'PATIENT_ENTERED']).default('PATIENT_ENTERED'),
    providerName: z.string().trim().max(255).optional(),
    documentDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
      .optional(),
  })
  .strict();

export const createConsentGrantSchema = z
  .object({
    granteeUserId: uuidSchema,
    resourceType: z.string().trim().min(2).max(50),
    resourceId: uuidSchema.nullable().optional(),
    permission: consentPermissionSchema,
    purpose: z.string().trim().min(3).max(500),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .strict();

export const revokeConsentSchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .optional();

export const skydiveQuerySchema = z
  .object({
    prompt: z.string().trim().min(2).max(1000),
    locale: supportedLocaleSchema.default('en'),
  })
  .strict();

// ---- Prompt 05: Guardian Care Notes & Daily Check-ins ----

export const createCareNoteSchema = z
  .object({
    note: z.string().trim().min(2).max(2000),
    visibility: z.enum(['private', 'guardians', 'care_team']).default('guardians'),
  })
  .strict();

export const createDailyCheckinSchema = z
  .object({
    status: z.enum(['pending', 'completed', 'missed']).default('completed'),
    scheduledAt: z.string().datetime().optional(),
  })
  .strict();

// ---- Prompt 06: Pharmacy Portal, Stock & Refill Requests ----

export const registerPharmacySchema = z
  .object({
    name: z.string().trim().min(2).max(255),
    registrationNumber: z.string().trim().min(3).max(128),
  })
  .strict();

export const createStockRecordSchema = z
  .object({
    medicineName: z.string().trim().min(1).max(255),
    strength: z.string().trim().max(100).optional(),
    packSize: z.string().trim().max(100).optional(),
    availabilityStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'unknown']),
    quantityBand: z.string().trim().max(30).optional(),
  })
  .strict();

export const updateStockRecordSchema = z
  .object({
    availabilityStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'unknown']).optional(),
    quantityBand: z.string().trim().max(30).nullable().optional(),
    packSize: z.string().trim().max(100).nullable().optional(),
  })
  .strict();

export const createRefillRequestSchema = z
  .object({
    medicinePlanId: uuidSchema,
    pharmacyPartnerId: uuidSchema.optional(),
    prescriptionId: uuidSchema.optional(),
    patientNote: z.string().trim().max(500).optional(),
  })
  .strict();

export const updateRefillStatusSchema = z
  .object({
    status: z.enum([
      'available',
      'partially_available',
      'unavailable',
      'clarification_required',
      'confirmed',
      'completed',
      'cancelled',
    ]),
  })
  .strict();

export const verifyPartnerSchema = z
  .object({
    verificationStatus: z.enum(['verified', 'rejected', 'suspended', 'pending']),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();
