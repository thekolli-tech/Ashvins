import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ProvidersService } from './providers.service';

const PROVIDER_USER: AuthenticatedUser = {
  id: '00000000-0000-0000-0000-000000000011',
  firebaseUid: 'fb-prov-1',
  phone: '+919000000011',
  fullName: 'Dr. Test',
  email: null,
  status: 'active',
  roles: ['DOCTOR'],
  patientProfileId: null,
  onboardingCompleted: true,
};

const ADMIN_USER: AuthenticatedUser = {
  ...PROVIDER_USER,
  id: '00000000-0000-0000-0000-000000000001',
  roles: ['ADMIN'],
};

function makeProviderRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: '00000000-0000-0000-0000-000000000050',
    name: 'Sunrise Clinic',
    display_name: 'Sunrise Clinic',
    partner_type: 'clinic',
    registration_number: 'REG-12345',
    verification_status: 'pending',
    lifecycle_status: 'SUBMITTED',
    contact_phone: '+919000000011',
    contact_email: 'clinic@example.com',
    address_line: '12 Main St',
    city: 'Bengaluru',
    state: 'KA',
    postal_code: '560001',
    submitted_at: new Date('2027-01-01T00:00:00Z'),
    reviewed_at: null,
    reviewed_by: null,
    rejection_reason: null,
    created_at: new Date('2027-01-01T00:00:00Z'),
    updated_at: new Date('2027-01-01T00:00:00Z'),
    ...overrides,
  };
}

describe('ProvidersService', () => {
  it('blocks non-admin self-approval on reviewProvider', async () => {
    const db = { withRls: jest.fn() };
    const audit = { recordEvent: jest.fn() };
    const r2 = {
      createPresignedUploadUrl: jest.fn(),
      createPresignedDownloadUrl: jest.fn(),
      headObject: jest.fn(),
    };
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    await expect(
      service.reviewProvider(PROVIDER_USER, '00000000-0000-0000-0000-000000000050', {
        targetStatus: 'VERIFIED',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires >=5 char rejection reason when ADMIN rejects a provider', async () => {
    const row = makeProviderRow({ lifecycle_status: 'SUBMITTED' });
    const mockTx = {
      execute: jest.fn(async () => ({ rows: [row] })),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const r2 = {
      createPresignedUploadUrl: jest.fn(),
      createPresignedDownloadUrl: jest.fn(),
      headObject: jest.fn(),
    };
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    await expect(
      service.reviewProvider(ADMIN_USER, row.id, {
        targetStatus: 'REJECTED',
        reason: 'bad',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('blocks executable verification document uploads before hitting R2', async () => {
    const db = { withRls: jest.fn() };
    const audit = { recordEvent: jest.fn() };
    const r2 = {
      createPresignedUploadUrl: jest.fn(),
      createPresignedDownloadUrl: jest.fn(),
      headObject: jest.fn(),
    };
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    await expect(
      service.requestVerificationDocumentUpload(
        PROVIDER_USER,
        '00000000-0000-0000-0000-000000000050',
        {
          documentCategory: 'license',
          filename: 'malware.exe',
          mimeType: 'application/pdf',
          fileSize: 1024,
          checksumSha256: 'a'.repeat(64),
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(r2.createPresignedUploadUrl).not.toHaveBeenCalled();
  });

  it('issues short-lived private R2 presigned upload URL for valid PDF and hides raw object_key', async () => {
    const mockDoc = {
      id: '00000000-0000-0000-0000-000000000077',
      partner_id: '00000000-0000-0000-0000-000000000050',
      document_category: 'medical_license',
      object_key: 'providers/secret/key',
      mime_type: 'application/pdf',
      file_size: 2048,
      checksum_sha256: 'b'.repeat(64),
      upload_status: 'PENDING_UPLOAD',
      uploaded_by: PROVIDER_USER.id,
      created_at: new Date('2027-01-01T00:00:00Z'),
      updated_at: new Date('2027-01-01T00:00:00Z'),
    };
    const mockTx = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 'member-1' }],
          }),
        }),
      }),
      execute: jest.fn(async () => ({ rows: [mockDoc] })),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const r2 = {
      createPresignedUploadUrl: jest.fn(async () => ({
        url: 'https://r2.example/presigned-put',
        expiresInSeconds: 300,
      })),
    };
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    const res = await service.requestVerificationDocumentUpload(
      PROVIDER_USER,
      mockDoc.partner_id,
      {
        documentCategory: 'medical_license',
        filename: 'license.pdf',
        mimeType: 'application/pdf',
        fileSize: 2048,
        checksumSha256: 'b'.repeat(64),
      },
    );

    expect(res.uploadUrl).toBe('https://r2.example/presigned-put');
    expect(res.expiresInSeconds).toBe(300);
    expect('objectKey' in res.document).toBe(false);
    expect(audit.recordEvent).toHaveBeenCalledTimes(1);
  });
});
