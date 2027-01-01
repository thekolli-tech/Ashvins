import { ConflictException, ForbiddenException } from '@nestjs/common';

export const PROVIDER_LIFECYCLE_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
] as const;

export type ProviderLifecycleStatus = (typeof PROVIDER_LIFECYCLE_STATUSES)[number];

export const ALLOWED_PROVIDER_TRANSITIONS: Record<
  ProviderLifecycleStatus,
  readonly ProviderLifecycleStatus[]
> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW', 'VERIFIED', 'REJECTED'],
  UNDER_REVIEW: ['VERIFIED', 'REJECTED'],
  VERIFIED: ['SUSPENDED'],
  REJECTED: ['DRAFT', 'SUBMITTED'],
  SUSPENDED: ['VERIFIED'],
};

const ADMIN_ONLY_TARGETS = new Set<ProviderLifecycleStatus>([
  'UNDER_REVIEW',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
]);

export function assertValidProviderTransition(params: {
  from: ProviderLifecycleStatus;
  to: ProviderLifecycleStatus;
  isAdmin: boolean;
  rejectionReason?: string;
}): void {
  if (params.from === params.to) return;

  if (ADMIN_ONLY_TARGETS.has(params.to) && !params.isAdmin) {
    throw new ForbiddenException(
      `Only an authorized ADMIN reviewer may transition a provider to ${params.to}.`,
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
