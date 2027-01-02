import { ConflictException, ForbiddenException } from '@nestjs/common';

export const PROVIDER_LIFECYCLE_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'ADDITIONAL_INFORMATION_REQUIRED',
  'APPROVED',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
  'EXPIRED',
] as const;

export type ProviderLifecycleStatus = (typeof PROVIDER_LIFECYCLE_STATUSES)[number];

export const PUBLIC_DISCOVERABLE_STATUSES: readonly ProviderLifecycleStatus[] = [
  'APPROVED',
  'VERIFIED',
];

export const ALLOWED_PROVIDER_TRANSITIONS: Record<
  ProviderLifecycleStatus,
  readonly ProviderLifecycleStatus[]
> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: [
    'UNDER_REVIEW',
    'ADDITIONAL_INFORMATION_REQUIRED',
    'APPROVED',
    'VERIFIED',
    'REJECTED',
  ],
  UNDER_REVIEW: [
    'ADDITIONAL_INFORMATION_REQUIRED',
    'APPROVED',
    'VERIFIED',
    'REJECTED',
    'EXPIRED',
  ],
  ADDITIONAL_INFORMATION_REQUIRED: ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED'],
  APPROVED: ['SUSPENDED', 'EXPIRED'],
  VERIFIED: ['SUSPENDED', 'EXPIRED'],
  REJECTED: ['DRAFT', 'SUBMITTED'],
  SUSPENDED: ['APPROVED', 'VERIFIED', 'UNDER_REVIEW'],
  EXPIRED: ['SUBMITTED', 'UNDER_REVIEW'],
};

const SUPER_ADMIN_ONLY_TARGETS = new Set<ProviderLifecycleStatus>([
  'UNDER_REVIEW',
  'ADDITIONAL_INFORMATION_REQUIRED',
  'APPROVED',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
  'EXPIRED',
]);

export function isProviderPubliclyDiscoverable(status: ProviderLifecycleStatus): boolean {
  return PUBLIC_DISCOVERABLE_STATUSES.includes(status);
}

export function assertValidProviderTransition(params: {
  from: ProviderLifecycleStatus;
  to: ProviderLifecycleStatus;
  isSuperAdmin: boolean;
  isAdmin?: boolean;
  rejectionReason?: string;
  additionalInfoNote?: string;
}): void {
  if (params.from === params.to) return;

  if (SUPER_ADMIN_ONLY_TARGETS.has(params.to) && !params.isSuperAdmin) {
    throw new ForbiddenException(
      `Only an authorized Platform SUPER_ADMIN may transition a provider to ${params.to}. Ordinary administrators cannot approve or reject providers.`,
    );
  }

  if (!ALLOWED_PROVIDER_TRANSITIONS[params.from].includes(params.to)) {
    throw new ConflictException(
      `Invalid provider lifecycle transition from ${params.from} to ${params.to}.`,
    );
  }

  if (params.to === 'REJECTED' && (!params.rejectionReason || params.rejectionReason.trim().length < 5)) {
    throw new ConflictException('A rejection reason (at least 5 characters) is required.');
  }

  if (
    params.to === 'ADDITIONAL_INFORMATION_REQUIRED' &&
    (!params.additionalInfoNote || params.additionalInfoNote.trim().length < 5)
  ) {
    throw new ConflictException('Please specify which additional information or documents are required.');
  }
}

export function isLicenseExpired(expiryDate: string | Date | null | undefined, now = new Date()): boolean {
  if (!expiryDate) return false;
  const parsed = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) return false;
  // Treat expiry_date as valid through the end of that UTC calendar day
  const endOfDay = new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 23, 59, 59, 999),
  );
  return now.getTime() > endOfDay.getTime();
}

export function isLicenseExpiringSoon(
  expiryDate: string | Date | null | undefined,
  windowDays = 30,
  now = new Date(),
): boolean {
  if (!expiryDate || isLicenseExpired(expiryDate, now)) return false;
  const parsed = expiryDate instanceof Date ? expiryDate : new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const diffMs = parsed.getTime() - now.getTime();
  return diffMs <= windowDays * 24 * 60 * 60 * 1000;
}

export function hasExpiredMandatoryLicense(
  docs: ReadonlyArray<{ isMandatory: boolean; expiryDate: string | Date | null | undefined }>,
  now = new Date(),
): boolean {
  return docs.some((doc) => doc.isMandatory && isLicenseExpired(doc.expiryDate, now));
}

export const ALLOWED_VERIFICATION_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_VERIFICATION_DOC_BYTES = 20 * 1024 * 1024; // 20 MB

export function validateVerificationDocumentMeta(params: {
  mimeType: string;
  fileSize: number;
  filename: string;
}): { ok: true } | { ok: false; reason: string } {
  const lowerName = params.filename.toLowerCase();
  if (/\.(exe|bat|cmd|sh|js|mjs|ps1|apk|dll|php|py)$/.test(lowerName)) {
    return { ok: false, reason: 'Executable or script files are strictly prohibited.' };
  }
  if (!ALLOWED_VERIFICATION_MIME_TYPES.has(params.mimeType)) {
    return { ok: false, reason: 'Unsupported file type. Allowed: PDF, JPEG, PNG, WebP.' };
  }
  if (!Number.isFinite(params.fileSize) || params.fileSize <= 0 || params.fileSize > MAX_VERIFICATION_DOC_BYTES) {
    return { ok: false, reason: 'File size must be between 1 byte and 20 MB.' };
  }
  return { ok: true };
}
