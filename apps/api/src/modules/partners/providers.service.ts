import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, partnerMembers, partners, sql } from '@g-health/database';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import { R2StorageService } from '../health-documents/r2-storage.service';
import {
  assertValidProviderTransition,
  hasExpiredMandatoryLicense,
  isLicenseExpired,
  isLicenseExpiringSoon,
  validateVerificationDocumentMeta,
  type ProviderLifecycleStatus,
} from './provider-lifecycle';

export type ProviderType = 'pharmacy' | 'doctor' | 'clinic' | 'hospital' | 'lab';

export interface ProviderProfileView {
  id: string;
  name: string;
  displayName: string | null;
  partnerType: ProviderType;
  registrationNumber: string;
  verificationStatus: string;
  lifecycleStatus: ProviderLifecycleStatus;
  contactPhone: string | null;
  contactEmail: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  ownerEmail: string | null;
  additionalInfoNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderDocView {
  id: string;
  partnerId: string;
  documentCategory: string;
  mimeType: string;
  fileSize: number;
  checksumSha256: string;
  uploadStatus: string;
  uploadedBy: string;
  licenseNumber: string | null;
  issuingAuthority: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  isMandatory: boolean;
  replacesDocumentId: string | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface RawProviderRow {
  id: string;
  name: string;
  display_name: string | null;
  partner_type: string;
  registration_number: string;
  verification_status: string;
  lifecycle_status: string;
  contact_phone: string | null;
  contact_email: string | null;
  address_line: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  additional_info_note: string | null;
  submitted_at: Date | string | null;
  reviewed_at: Date | string | null;
  reviewed_by: string | null;
  rejection_reason: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface RawDocRow {
  id: string;
  partner_id: string;
  document_category: string;
  object_key: string;
  mime_type: string;
  file_size: number;
  checksum_sha256: string;
  upload_status: string;
  uploaded_by: string;
  license_number: string | null;
  issuing_authority: string | null;
  issue_date: Date | string | null;
  expiry_date: Date | string | null;
  is_mandatory: boolean | null;
  replaces_document_id: string | null;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function getRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (
    result &&
    typeof result === 'object' &&
    'rows' in result &&
    Array.isArray((result as { rows: unknown[] }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function toDateOnly(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function toProviderView(row: RawProviderRow): ProviderProfileView {
  return {
    id: row.id,
    name: row.name,
    displayName: row.display_name,
    partnerType: row.partner_type as ProviderType,
    registrationNumber: row.registration_number,
    verificationStatus: row.verification_status,
    lifecycleStatus: row.lifecycle_status as ProviderLifecycleStatus,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    addressLine: row.address_line,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    ownerName: row.owner_name ?? null,
    ownerPhone: row.owner_phone ?? null,
    ownerEmail: row.owner_email ?? null,
    additionalInfoNote: row.additional_info_note ?? null,
    submittedAt: toIso(row.submitted_at),
    reviewedAt: toIso(row.reviewed_at),
    reviewedBy: row.reviewed_by,
    rejectionReason: row.rejection_reason,
    createdAt: toIso(row.created_at) ?? '',
    updatedAt: toIso(row.updated_at) ?? '',
  };
}

function toDocView(row: RawDocRow): ProviderDocView {
  // Never expose raw private objectKey to clients
  const isMandatory = Boolean(row.is_mandatory ?? true);
  return {
    id: row.id,
    partnerId: row.partner_id,
    documentCategory: row.document_category,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    checksumSha256: row.checksum_sha256,
    uploadStatus: row.upload_status,
    uploadedBy: row.uploaded_by,
    licenseNumber: row.license_number ?? null,
    issuingAuthority: row.issuing_authority ?? null,
    issueDate: toDateOnly(row.issue_date),
    expiryDate: toDateOnly(row.expiry_date),
    isMandatory,
    replacesDocumentId: row.replaces_document_id ?? null,
    isExpired: isLicenseExpired(row.expiry_date),
    isExpiringSoon: isLicenseExpiringSoon(row.expiry_date, 30),
    reviewNote: row.review_note ?? null,
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: toIso(row.reviewed_at),
    createdAt: toIso(row.created_at) ?? '',
    updatedAt: toIso(row.updated_at) ?? '',
  };
}

function mapLifecycleToLegacyVerification(lifecycle: ProviderLifecycleStatus): string {
  switch (lifecycle) {
    case 'APPROVED':
    case 'VERIFIED':
      return 'verified';
    case 'REJECTED':
      return 'rejected';
    case 'SUSPENDED':
    case 'EXPIRED':
      return 'suspended';
    default:
      return 'pending';
  }
}

@Injectable()
export class ProvidersService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
    private readonly r2Storage: R2StorageService,
  ) {}

  private hasSuperAdmin(user: AuthenticatedUser): boolean {
    return user.roles.includes('SUPER_ADMIN');
  }

  private async assertMemberOrSuperAdmin(
    tx: Parameters<Parameters<DatabaseService['withRls']>[1]>[0],
    user: AuthenticatedUser,
    partnerId: string,
  ): Promise<void> {
    if (this.hasSuperAdmin(user)) return;
    const [member] = await tx
      .select({ id: partnerMembers.id })
      .from(partnerMembers)
      .where(
        and(
          eq(partnerMembers.partnerId, partnerId),
          eq(partnerMembers.userId, user.id),
          eq(partnerMembers.status, 'active'),
        ),
      )
      .limit(1);

    if (!member) {
      throw new ForbiddenException(
        'Active provider membership or Platform SUPER_ADMIN role is required.',
      );
    }
  }

  /**
   * Public discovery search — STRICTLY returns only APPROVED / VERIFIED providers.
   * Unapproved, draft, submitted, rejected, suspended, and expired providers NEVER appear.
   */
  async listPublicApprovedProviders(filter?: { partnerType?: ProviderType; city?: string }) {
    const db = this.dbService.getClient();
    const res = await db.execute(
      sql`
        SELECT id, name, display_name, partner_type, city, state, postal_code, lifecycle_status
        FROM partners
        WHERE lifecycle_status IN ('APPROVED', 'VERIFIED')
        ORDER BY display_name ASC NULLS LAST, name ASC
        LIMIT 100
      `,
    );
    const rows = getRows<{
      id: string;
      name: string;
      display_name: string | null;
      partner_type: string;
      city: string | null;
      state: string | null;
      postal_code: string | null;
      lifecycle_status: string;
    }>(res);

    return rows
      .filter((r) => !filter?.partnerType || r.partner_type === filter.partnerType)
      .filter(
        (r) =>
          !filter?.city ||
          (r.city ?? '').toLowerCase().includes(filter.city.trim().toLowerCase()),
      )
      .map((r) => ({
        id: r.id,
        name: r.display_name ?? r.name,
        partnerType: r.partner_type as ProviderType,
        city: r.city,
        state: r.state,
        postalCode: r.postal_code,
        verificationStatus: 'APPROVED' as const,
      }));
  }

  async listMyProviders(user: AuthenticatedUser): Promise<ProviderProfileView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const res = await tx.execute(
          sql`
            SELECT p.*
            FROM partners p
            INNER JOIN partner_members pm ON pm.partner_id = p.id
            WHERE pm.user_id = ${user.id}::uuid AND pm.status = 'active'
            ORDER BY p.created_at DESC
          `,
        );
        return getRows<RawProviderRow>(res).map(toProviderView);
      },
    );
  }

  async listAllProvidersForSuperAdmin(
    user: AuthenticatedUser,
    statusFilter?: ProviderLifecycleStatus,
  ): Promise<ProviderProfileView[]> {
    if (!this.hasSuperAdmin(user)) {
      throw new ForbiddenException(
        'Platform SUPER_ADMIN role is required to inspect provider verification applications.',
      );
    }
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const query = statusFilter
          ? sql`SELECT * FROM partners WHERE lifecycle_status = ${statusFilter} ORDER BY created_at DESC LIMIT 100`
          : sql`SELECT * FROM partners ORDER BY created_at DESC LIMIT 100`;
        const res = await tx.execute(query);
        return getRows<RawProviderRow>(res).map(toProviderView);
      },
    );
  }

  async registerProvider(
    user: AuthenticatedUser,
    input: {
      name: string;
      displayName?: string;
      partnerType: ProviderType;
      registrationNumber: string;
      contactPhone?: string;
      contactEmail?: string;
      addressLine?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      ownerName?: string;
      ownerPhone?: string;
      ownerEmail?: string;
    },
  ): Promise<ProviderProfileView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const dup = await tx
          .select({ id: partners.id })
          .from(partners)
          .where(
            and(
              eq(partners.partnerType, input.partnerType),
              eq(partners.registrationNumber, input.registrationNumber),
            ),
          )
          .limit(1);

        if (dup.length > 0) {
          throw new ConflictException(
            'A provider with this type and registration number is already registered.',
          );
        }

        const res = await tx.execute(
          sql`
            INSERT INTO partners (
              name, display_name, partner_type, registration_number,
              verification_status, lifecycle_status,
              contact_phone, contact_email, address_line, city, state, postal_code,
              owner_name, owner_phone, owner_email
            ) VALUES (
              ${input.name},
              ${input.displayName ?? input.name},
              ${input.partnerType},
              ${input.registrationNumber},
              'pending',
              'DRAFT',
              ${input.contactPhone ?? null},
              ${input.contactEmail ?? null},
              ${input.addressLine ?? null},
              ${input.city ?? null},
              ${input.state ?? null},
              ${input.postalCode ?? null},
              ${input.ownerName ?? null},
              ${input.ownerPhone ?? null},
              ${input.ownerEmail ?? null}
            )
            RETURNING *
          `,
        );
        const created = getRows<RawProviderRow>(res)[0];
        if (!created) throw new Error('Failed to create provider record.');

        await tx.insert(partnerMembers).values({
          partnerId: created.id,
          userId: user.id,
          partnerRole: 'owner',
          status: 'active',
        });

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PROVIDER_REGISTERED',
          resourceType: 'partner',
          resourceId: created.id,
          metadata: { partnerType: input.partnerType, lifecycleStatus: 'DRAFT' },
        });

        return toProviderView(created);
      },
    );
  }

  async updateProviderProfile(
    user: AuthenticatedUser,
    partnerId: string,
    input: {
      displayName?: string;
      contactPhone?: string;
      contactEmail?: string;
      addressLine?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      ownerName?: string;
      ownerPhone?: string;
      ownerEmail?: string;
    },
  ): Promise<ProviderProfileView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrSuperAdmin(tx, user, partnerId);

        const res = await tx.execute(
          sql`
            UPDATE partners
            SET
              display_name = COALESCE(${input.displayName ?? null}, display_name),
              contact_phone = COALESCE(${input.contactPhone ?? null}, contact_phone),
              contact_email = COALESCE(${input.contactEmail ?? null}, contact_email),
              address_line = COALESCE(${input.addressLine ?? null}, address_line),
              city = COALESCE(${input.city ?? null}, city),
              state = COALESCE(${input.state ?? null}, state),
              postal_code = COALESCE(${input.postalCode ?? null}, postal_code),
              owner_name = COALESCE(${input.ownerName ?? null}, owner_name),
              owner_phone = COALESCE(${input.ownerPhone ?? null}, owner_phone),
              owner_email = COALESCE(${input.ownerEmail ?? null}, owner_email),
              updated_at = now()
            WHERE id = ${partnerId}::uuid
            RETURNING *
          `,
        );
        const updated = getRows<RawProviderRow>(res)[0];
        if (!updated) throw new NotFoundException('Provider not found.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PROVIDER_PROFILE_UPDATED',
          resourceType: 'partner',
          resourceId: partnerId,
          metadata: { updatedFields: Object.keys(input) },
        });

        return toProviderView(updated);
      },
    );
  }

  async submitApplication(user: AuthenticatedUser, partnerId: string): Promise<ProviderProfileView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrSuperAdmin(tx, user, partnerId);

        const curRes = await tx.execute(
          sql`SELECT * FROM partners WHERE id = ${partnerId}::uuid LIMIT 1`,
        );
        const current = getRows<RawProviderRow>(curRes)[0];
        if (!current) throw new NotFoundException('Provider not found.');

        const from = current.lifecycle_status as ProviderLifecycleStatus;
        assertValidProviderTransition({
          from,
          to: 'SUBMITTED',
          isSuperAdmin: this.hasSuperAdmin(user),
        });

        const updRes = await tx.execute(
          sql`
            UPDATE partners
            SET lifecycle_status = 'SUBMITTED',
                verification_status = 'pending',
                submitted_at = now(),
                rejection_reason = NULL,
                additional_info_note = NULL,
                updated_at = now()
            WHERE id = ${partnerId}::uuid
            RETURNING *
          `,
        );
        const updated = getRows<RawProviderRow>(updRes)[0];
        if (!updated) throw new NotFoundException('Provider not found.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PROVIDER_APPLICATION_SUBMITTED',
          resourceType: 'partner',
          resourceId: partnerId,
          metadata: { from, to: 'SUBMITTED' },
        });

        return toProviderView(updated);
      },
    );
  }

  async requestVerificationDocumentUpload(
    user: AuthenticatedUser,
    partnerId: string,
    input: {
      documentCategory: string;
      filename: string;
      mimeType: string;
      fileSize: number;
      checksumSha256: string;
      licenseNumber?: string;
      issuingAuthority?: string;
      issueDate?: string;
      expiryDate?: string;
      isMandatory?: boolean;
      replacesDocumentId?: string;
    },
  ): Promise<{ document: ProviderDocView; uploadUrl: string; expiresInSeconds: number }> {
    const check = validateVerificationDocumentMeta({
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      filename: input.filename,
    });
    if (!check.ok) {
      throw new BadRequestException(check.reason);
    }

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrSuperAdmin(tx, user, partnerId);

        const docId = randomUUID();
        const objectKey = `providers/${partnerId}/verification/${docId}`;

        const presigned = await this.r2Storage.createPresignedUploadUrl({
          storageKey: objectKey,
          mimeType: input.mimeType,
          checksumSha256: input.checksumSha256,
        });

        const insRes = await tx.execute(
          sql`
            INSERT INTO provider_verification_documents (
              id, partner_id, document_category, object_key,
              mime_type, file_size, checksum_sha256, upload_status, uploaded_by,
              license_number, issuing_authority, issue_date, expiry_date,
              is_mandatory, replaces_document_id
            ) VALUES (
              ${docId}::uuid,
              ${partnerId}::uuid,
              ${input.documentCategory},
              ${objectKey},
              ${input.mimeType},
              ${input.fileSize},
              ${input.checksumSha256},
              'PENDING_UPLOAD',
              ${user.id}::uuid,
              ${input.licenseNumber ?? null},
              ${input.issuingAuthority ?? null},
              ${input.issueDate ?? null}::date,
              ${input.expiryDate ?? null}::date,
              ${input.isMandatory ?? true},
              ${input.replacesDocumentId ?? null}::uuid
            )
            RETURNING *
          `,
        );
        const created = getRows<RawDocRow>(insRes)[0];
        if (!created) throw new Error('Failed to create verification document record.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: input.replacesDocumentId
            ? 'PROVIDER_LICENSE_RENEWAL_INITIATED'
            : 'PROVIDER_DOC_UPLOAD_INITIATED',
          resourceType: 'provider_verification_document',
          resourceId: created.id,
          metadata: {
            partnerId,
            category: input.documentCategory,
            mimeType: input.mimeType,
            replacesDocumentId: input.replacesDocumentId ?? null,
          },
        });

        return {
          document: toDocView(created),
          uploadUrl: presigned.url,
          expiresInSeconds: presigned.expiresInSeconds,
        };
      },
    );
  }

  async completeVerificationDocumentUpload(
    user: AuthenticatedUser,
    partnerId: string,
    docId: string,
  ): Promise<ProviderDocView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrSuperAdmin(tx, user, partnerId);

        const res = await tx.execute(
          sql`SELECT * FROM provider_verification_documents WHERE id = ${docId}::uuid AND partner_id = ${partnerId}::uuid LIMIT 1`,
        );
        const doc = getRows<RawDocRow>(res)[0];
        if (!doc) throw new NotFoundException('Verification document not found.');

        const head = await this.r2Storage.headObject(doc.object_key);
        if (!head.exists) {
          throw new BadRequestException('Uploaded object was not found in private storage.');
        }

        const updRes = await tx.execute(
          sql`
            UPDATE provider_verification_documents
            SET upload_status = 'UPLOADED', updated_at = now()
            WHERE id = ${docId}::uuid
            RETURNING *
          `,
        );
        const updated = getRows<RawDocRow>(updRes)[0];
        if (!updated) throw new NotFoundException('Verification document not found.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PROVIDER_DOC_UPLOAD_COMPLETED',
          resourceType: 'provider_verification_document',
          resourceId: updated.id,
          metadata: { partnerId, uploadStatus: 'UPLOADED' },
        });

        return toDocView(updated);
      },
    );
  }

  async listVerificationDocuments(
    user: AuthenticatedUser,
    partnerId: string,
  ): Promise<ProviderDocView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrSuperAdmin(tx, user, partnerId);
        const res = await tx.execute(
          sql`SELECT * FROM provider_verification_documents WHERE partner_id = ${partnerId}::uuid ORDER BY created_at DESC`,
        );
        return getRows<RawDocRow>(res).map(toDocView);
      },
    );
  }

  async getVerificationDocumentDownloadUrl(
    user: AuthenticatedUser,
    partnerId: string,
    docId: string,
  ): Promise<{ url: string; expiresInSeconds: number }> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrSuperAdmin(tx, user, partnerId);
        const res = await tx.execute(
          sql`SELECT * FROM provider_verification_documents WHERE id = ${docId}::uuid AND partner_id = ${partnerId}::uuid LIMIT 1`,
        );
        const doc = getRows<RawDocRow>(res)[0];
        if (!doc) throw new NotFoundException('Verification document not found.');

        const signed = await this.r2Storage.createPresignedDownloadUrl(doc.object_key);

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PROVIDER_DOC_DOWNLOAD_URL_ISSUED',
          resourceType: 'provider_verification_document',
          resourceId: doc.id,
          metadata: { partnerId },
        });

        return signed;
      },
    );
  }

  async reviewDocument(
    superAdminUser: AuthenticatedUser,
    partnerId: string,
    docId: string,
    input: { decision: 'VERIFIED' | 'REJECTED'; reviewNote?: string },
  ): Promise<ProviderDocView> {
    if (!this.hasSuperAdmin(superAdminUser)) {
      throw new ForbiddenException(
        'Only an authorized Platform SUPER_ADMIN may verify or reject license documents.',
      );
    }
    if (input.decision === 'REJECTED' && (!input.reviewNote || input.reviewNote.trim().length < 5)) {
      throw new BadRequestException('A review note (at least 5 characters) is required when rejecting a license.');
    }

    return this.dbService.withRls(
      {
        userId: superAdminUser.id,
        userPhone: superAdminUser.phone,
        roles: superAdminUser.roles,
        partnerIds: [],
      },
      async (tx) => {
        const updRes = await tx.execute(
          sql`
            UPDATE provider_verification_documents
            SET upload_status = ${input.decision},
                review_note = ${input.reviewNote ?? null},
                reviewed_by = ${superAdminUser.id}::uuid,
                reviewed_at = now(),
                updated_at = now()
            WHERE id = ${docId}::uuid AND partner_id = ${partnerId}::uuid
            RETURNING *
          `,
        );
        const updated = getRows<RawDocRow>(updRes)[0];
        if (!updated) throw new NotFoundException('Verification document not found.');

        await this.auditService.recordEvent(tx, {
          actorId: superAdminUser.id,
          action: 'PROVIDER_LICENSE_REVIEWED',
          resourceType: 'provider_verification_document',
          resourceId: docId,
          metadata: {
            partnerId,
            decision: input.decision,
            ...(input.reviewNote ? { reviewNote: input.reviewNote } : {}),
          },
        });

        return toDocView(updated);
      },
    );
  }

  async reviewProvider(
    superAdminUser: AuthenticatedUser,
    partnerId: string,
    input: {
      targetStatus: ProviderLifecycleStatus;
      reason?: string;
      additionalInfoNote?: string;
    },
  ): Promise<ProviderProfileView> {
    if (!this.hasSuperAdmin(superAdminUser)) {
      throw new ForbiddenException(
        'Only an authorized Platform SUPER_ADMIN may review, approve, reject, or suspend providers.',
      );
    }

    return this.dbService.withRls(
      {
        userId: superAdminUser.id,
        userPhone: superAdminUser.phone,
        roles: superAdminUser.roles,
        partnerIds: [],
      },
      async (tx) => {
        const curRes = await tx.execute(
          sql`SELECT * FROM partners WHERE id = ${partnerId}::uuid LIMIT 1`,
        );
        const current = getRows<RawProviderRow>(curRes)[0];
        if (!current) throw new NotFoundException('Provider not found.');

        const from = current.lifecycle_status as ProviderLifecycleStatus;
        assertValidProviderTransition({
          from,
          to: input.targetStatus,
          isSuperAdmin: true,
          rejectionReason: input.reason,
          additionalInfoNote: input.additionalInfoNote,
        });

        // Prevent approving providers with expired mandatory licenses
        if (input.targetStatus === 'APPROVED' || input.targetStatus === 'VERIFIED') {
          const docsRes = await tx.execute(
            sql`SELECT is_mandatory, expiry_date FROM provider_verification_documents WHERE partner_id = ${partnerId}::uuid`,
          );
          const docs = getRows<{ is_mandatory: boolean | null; expiry_date: Date | string | null }>(
            docsRes,
          ).map((d) => ({
            isMandatory: Boolean(d.is_mandatory ?? true),
            expiryDate: d.expiry_date,
          }));
          if (hasExpiredMandatoryLicense(docs)) {
            throw new ConflictException(
              'Cannot approve provider: one or more mandatory licenses have expired.',
            );
          }
        }

        const legacyStatus = mapLifecycleToLegacyVerification(input.targetStatus);
        const updRes = await tx.execute(
          sql`
            UPDATE partners
            SET lifecycle_status = ${input.targetStatus},
                verification_status = ${legacyStatus},
                reviewed_at = now(),
                reviewed_by = ${superAdminUser.id}::uuid,
                rejection_reason = ${input.targetStatus === 'REJECTED' ? (input.reason ?? null) : null},
                additional_info_note = ${input.targetStatus === 'ADDITIONAL_INFORMATION_REQUIRED' ? (input.additionalInfoNote ?? null) : null},
                updated_at = now()
            WHERE id = ${partnerId}::uuid
            RETURNING *
          `,
        );
        const updated = getRows<RawProviderRow>(updRes)[0];
        if (!updated) throw new NotFoundException('Provider not found.');

        await this.auditService.recordEvent(tx, {
          actorId: superAdminUser.id,
          action: 'PROVIDER_LIFECYCLE_REVIEWED',
          resourceType: 'partner',
          resourceId: partnerId,
          metadata: {
            from,
            to: input.targetStatus,
            verificationStatus: legacyStatus,
            ...(input.reason ? { reason: input.reason } : {}),
            ...(input.additionalInfoNote ? { additionalInfoNote: input.additionalInfoNote } : {}),
          },
        });

        return toProviderView(updated);
      },
    );
  }
}
