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

const ORDINARY_ADMIN: AuthenticatedUser = {
  ...PROVIDER_USER,
  id: '00000000-0000-0000-0000-000000000002',
  roles: ['ADMIN'],
};

const SUPER_ADMIN: AuthenticatedUser = {
  ...PROVIDER_USER,
  id: '00000000-0000-0000-0000-000000000001',
  roles: ['SUPER_ADMIN'],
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
    owner_name: 'Dr. Test',
    owner_phone: '+919000000011',
    owner_email: 'owner@example.com',
    additional_info_note: null,
    submitted_at: new Date('2027-01-01T00:00:00Z'),
    reviewed_at: null,
    reviewed_by: null,
    rejection_reason: null,
    created_at: new Date('2027-01-01T00:00:00Z'),
    updated_at: new Date('2027-01-01T00:00:00Z'),
    ...overrides,
  };
}

describe('ProvidersService (License Verification & Super Admin Approval)', () => {
  it('blocks ordinary ADMIN and provider users from approving or reviewing providers', async () => {
    const db = { withRls: jest.fn() };
    const audit = { recordEvent: jest.fn() };
    const r2 = {};
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    await expect(
      service.reviewProvider(PROVIDER_USER, '00000000-0000-0000-0000-000000000050', {
        targetStatus: 'APPROVED',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.reviewProvider(ORDINARY_ADMIN, '00000000-0000-0000-0000-000000000050', {
        targetStatus: 'APPROVED',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.reviewDocument(ORDINARY_ADMIN, '00000000-0000-0000-0000-000000000050', 'doc-1', {
        decision: 'VERIFIED',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks SUPER_ADMIN from approving a provider with an expired mandatory license', async () => {
    const row = makeProviderRow({ lifecycle_status: 'UNDER_REVIEW' });
    let call = 0;
    const mockTx = {
      execute: jest.fn(async () => {
        call += 1;
        if (call === 1) return { rows: [row] };
        return { rows: [{ is_mandatory: true, expiry_date: '2020-01-01' }] };
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const r2 = {};
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    await expect(
      service.reviewProvider(SUPER_ADMIN, row.id, { targetStatus: 'APPROVED' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(audit.recordEvent).not.toHaveBeenCalled();
  });

  it('records immutable audit event when SUPER_ADMIN approves a valid submission', async () => {
    const row = makeProviderRow({ lifecycle_status: 'UNDER_REVIEW' });
    const approvedRow = makeProviderRow({
      lifecycle_status: 'APPROVED',
      verification_status: 'verified',
      reviewed_by: SUPER_ADMIN.id,
      reviewed_at: new Date('2027-01-02T00:00:00Z'),
    });
    let call = 0;
    const mockTx = {
      execute: jest.fn(async () => {
        call += 1;
        if (call === 1) return { rows: [row] };
        if (call === 2) return { rows: [{ is_mandatory: true, expiry_date: '2030-12-31' }] };
        return { rows: [approvedRow] };
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const r2 = {};
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    const res = await service.reviewProvider(SUPER_ADMIN, row.id, { targetStatus: 'APPROVED' });
    expect(res.lifecycleStatus).toBe('APPROVED');
    expect(res.verificationStatus).toBe('verified');
    expect(audit.recordEvent).toHaveBeenCalledWith(
      mockTx,
      expect.objectContaining({ action: 'PROVIDER_LIFECYCLE_REVIEWED', resourceId: row.id }),
    );
  });

  it('blocks non-member providers from accessing another provider license documents', async () => {
    const mockTx = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const audit = { recordEvent: jest.fn() };
    const r2 = {};
    const service = new ProvidersService(db as never, audit as never, r2 as never);

    await expect(
      service.listVerificationDocuments(PROVIDER_USER, '00000000-0000-0000-0000-000000000999'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks executable uploads and records renewal replacement linkage requiring re-verification', async () => {
    const dbEmpty = { withRls: jest.fn() };
    const audit = { recordEvent: jest.fn() };
    const r2 = {
      createPresignedUploadUrl: jest.fn(async () => ({
        url: 'https://r2.example/put-renewal',
        expiresInSeconds: 300,
      })),
    };
    const svcBad = new ProvidersService(dbEmpty as never, audit as never, r2 as never);
    await expect(
      svcBad.requestVerificationDocumentUpload(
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

    const renewalRow = {
      id: '00000000-0000-0000-0000-000000000088',
      partner_id: '00000000-0000-0000-0000-000000000050',
      document_category: 'drug_license',
      object_key: 'providers/private/key',
      mime_type: 'application/pdf',
      file_size: 4096,
      checksum_sha256: 'c'.repeat(64),
      upload_status: 'PENDING_UPLOAD',
      uploaded_by: PROVIDER_USER.id,
      license_number: 'DL-2027-001',
      issuing_authority: 'State Drug Controller',
      issue_date: '2027-01-01',
      expiry_date: '2028-12-31',
      is_mandatory: true,
      replaces_document_id: '00000000-0000-0000-0000-000000000077',
      review_note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: new Date('2027-01-02T00:00:00Z'),
      updated_at: new Date('2027-01-02T00:00:00Z'),
    };
    const mockTx = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 'member-1' }],
          }),
        }),
      }),
      execute: jest.fn(async () => ({ rows: [renewalRow] })),
    };
    const db = { withRls: jest.fn(async (_ctx, fn) => fn(mockTx)) };
    const svc = new ProvidersService(db as never, audit as never, r2 as never);

    const res = await svc.requestVerificationDocumentUpload(
      PROVIDER_USER,
      renewalRow.partner_id,
      {
        documentCategory: 'drug_license',
        filename: 'renewal.pdf',
        mimeType: 'application/pdf',
        fileSize: 4096,
        checksumSha256: 'c'.repeat(64),
        licenseNumber: 'DL-2027-001',
        issuingAuthority: 'State Drug Controller',
        issueDate: '2027-01-01',
        expiryDate: '2028-12-31',
        replacesDocumentId: '00000000-0000-0000-0000-000000000077',
      },
    );
    expect(res.document.uploadStatus).toBe('PENDING_UPLOAD');
    expect(res.document.replacesDocumentId).toBe('00000000-0000-0000-0000-000000000077');
    expect('objectKey' in res.document).toBe(false);
    expect(audit.recordEvent).toHaveBeenCalledWith(
      mockTx,
      expect.objectContaining({ action: 'PROVIDER_LICENSE_RENEWAL_INITIATED' }),
    );
  });

  it('returns only approved providers in public search', async () => {
    const mockDb = {
      getClient: () => ({
        execute: jest.fn(async () => ({
          rows: [
            {
              id: 'p-1',
              name: 'Approved Clinic',
              display_name: 'Approved Clinic',
              partner_type: 'clinic',
              city: 'Bengaluru',
              state: 'KA',
              postal_code: '560001',
              lifecycle_status: 'APPROVED',
            },
          ],
        })),
      }),
    };
    const svc = new ProvidersService(mockDb as never, {} as never, {} as never);
    const out = await svc.listPublicApprovedProviders({ partnerType: 'clinic' });
    expect(out).toHaveLength(1);
    expect(out[0]?.verificationStatus).toBe('APPROVED');
  });
});
