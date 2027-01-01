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
  created_at: Date | string;
  updated_at: Date | string;
}

function getRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray((result as { rows: unknown[] }).rows)) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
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
  return {
    id: row.id,
    partnerId: row.partner_id,
    documentCategory: row.document_category,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    checksumSha256: row.checksum_sha256,
    uploadStatus: row.upload_status,
    uploadedBy: row.uploaded_by,
    createdAt: toIso(row.created_at) ?? '',
    updatedAt: toIso(row.updated_at) ?? '',
  };
}

function mapLifecycleToLegacyVerification(lifecycle: ProviderLifecycleStatus): string {
  switch (lifecycle) {
    case 'VERIFIED':
      return 'verified';
    case 'REJECTED':
      return 'rejected';
    case 'SUSPENDED':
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

  private async assertMemberOrAdmin(
    tx: Parameters<Parameters<DatabaseService['withRls']>[1]>[0],
    user: AuthenticatedUser,
    partnerId: string,
  ): Promise<void> {
    if (user.roles.includes('ADMIN')) return;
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
      throw new ForbiddenException('Active provider membership or ADMIN role is required.');
    }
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

  async listAllProvidersForAdmin(user: AuthenticatedUser): Promise<ProviderProfileView[]> {
    if (!user.roles.includes('ADMIN')) {
      throw new ForbiddenException('ADMIN role required.');
    }
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const res = await tx.execute(
          sql`SELECT * FROM partners ORDER BY created_at DESC LIMIT 100`,
        );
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
              contact_phone, contact_email, address_line, city, state, postal_code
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
              ${input.postalCode ?? null}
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
    },
  ): Promise<ProviderProfileView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [partnerId] },
      async (tx) => {
        await this.assertMemberOrAdmin(tx, user, partnerId);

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
        await this.assertMemberOrAdmin(tx, user, partnerId);

        const curRes = await tx.execute(
          sql`SELECT * FROM partners WHERE id = ${partnerId}::uuid LIMIT 1`,
        );
        const current = getRows<RawProviderRow>(curRes)[0];
        if (!current) throw new NotFoundException('Provider not found.');

        const from = current.lifecycle_status as ProviderLifecycleStatus;
        assertValidProviderTransition({
          from,
          to: 'SUBMITTED',
          isAdmin: user.roles.includes('ADMIN'),
        });

        const updRes = await tx.execute(
          sql`
            UPDATE partners
            SET lifecycle_status = 'SUBMITTED',
                verification_status = 'pending',
                submitted_at = now(),
                rejection_reason = NULL,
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
        await this.assertMemberOrAdmin(tx, user, partnerId);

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
              mime_type, file_size, checksum_sha256, upload_status, uploaded_by
            ) VALUES (
              ${docId}::uuid,
              ${partnerId}::uuid,
              ${input.documentCategory},
              ${objectKey},
              ${input.mimeType},
              ${input.fileSize},
              ${input.checksumSha256},
              'PENDING_UPLOAD',
              ${user.id}::uuid
            )
            RETURNING *
          `,
        );
        const created = getRows<RawDocRow>(insRes)[0];
        if (!created) throw new Error('Failed to create verification document record.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          action: 'PROVIDER_DOC_UPLOAD_INITIATED',
          resourceType: 'provider_verification_document',
          resourceId: created.id,
          metadata: { partnerId, category: input.documentCategory, mimeType: input.mimeType },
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
        await this.assertMemberOrAdmin(tx, user, partnerId);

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
        await this.assertMemberOrAdmin(tx, user, partnerId);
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
        await this.assertMemberOrAdmin(tx, user, partnerId);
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

  async reviewProvider(
    adminUser: AuthenticatedUser,
    partnerId: string,
    input: { targetStatus: ProviderLifecycleStatus; reason?: string },
  ): Promise<ProviderProfileView> {
    const isAdmin = adminUser.roles.includes('ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only an authorized ADMIN reviewer may review providers.');
    }

    return this.dbService.withRls(
      { userId: adminUser.id, userPhone: adminUser.phone, roles: adminUser.roles, partnerIds: [] },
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
          isAdmin: true,
          rejectionReason: input.reason,
        });

        const legacyStatus = mapLifecycleToLegacyVerification(input.targetStatus);
        const updRes = await tx.execute(
          sql`
            UPDATE partners
            SET lifecycle_status = ${input.targetStatus},
                verification_status = ${legacyStatus},
                reviewed_at = now(),
                reviewed_by = ${adminUser.id}::uuid,
                rejection_reason = ${input.targetStatus === 'REJECTED' ? (input.reason ?? null) : null},
                updated_at = now()
            WHERE id = ${partnerId}::uuid
            RETURNING *
          `,
        );
        const updated = getRows<RawProviderRow>(updRes)[0];
        if (!updated) throw new NotFoundException('Provider not found.');

        await this.auditService.recordEvent(tx, {
          actorId: adminUser.id,
          action: 'PROVIDER_LIFECYCLE_REVIEWED',
          resourceType: 'partner',
          resourceId: partnerId,
          metadata: {
            from,
            to: input.targetStatus,
            verificationStatus: legacyStatus,
            ...(input.reason ? { reason: input.reason } : {}),
          },
        });

        return toProviderView(updated);
      },
    );
  }
}
