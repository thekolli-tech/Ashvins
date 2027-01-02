import { z } from 'zod';

export const rlsSessionContextSchema = z.object({
  userId: z.string().uuid(),
  userPhone: z.string().min(4).max(32).optional(),
  roles: z.array(
    z.enum([
      'PATIENT',
      'GUARDIAN',
      'PHARMACIST',
      'DOCTOR',
      'CLINIC_STAFF',
      'HOSPITAL_STAFF',
      'LAB_STAFF',
      'ADMIN',
      'SUPER_ADMIN',
      'SUPPORT_AGENT',
      'ESCALATION_WORKER',
    ]),
  ),
  partnerIds: z.array(z.string().uuid()).default([]),
});

export type RlsSessionContext = z.infer<typeof rlsSessionContextSchema>;

export const appointmentRangeSchema = z
  .object({
    scheduledStart: z.coerce.date(),
    scheduledEnd: z.coerce.date().nullable().optional(),
  })
  .refine(
    (data) => !data.scheduledEnd || data.scheduledEnd.getTime() > data.scheduledStart.getTime(),
    { message: 'scheduledEnd must be after scheduledStart' },
  );

export const medicinePlanDateRangeSchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable()
      .optional(),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    message: 'endDate must be on or after startDate',
  });

export const healthDocumentMetaSchema = z.object({
  fileSize: z.number().int().min(0),
  checksumSha256: z.string().regex(/^[a-fA-F0-9]{64}$/),
  mimeType: z.string().min(3).max(100),
});
