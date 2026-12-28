import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, healthDocuments, isNull } from '@g-health/database';
import type {
  DataSourceType,
  DocumentType,
  HealthDocumentView,
  SignedUrlResponse,
} from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import { R2StorageService } from './r2-storage.service';

function toView(row: typeof healthDocuments.$inferSelect): HealthDocumentView {
  return {
    id: row.id,
    patientId: row.patientId,
    documentType: row.documentType as DocumentType,
    title: row.title,
    description: row.description,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    checksumSha256: row.checksumSha256,
    sourceType: row.sourceType as DataSourceType,
    providerName: row.providerName,
    documentDate: row.documentDate,
    uploadStatus: row.uploadStatus as HealthDocumentView['uploadStatus'],
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class HealthDocumentsService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
    private readonly r2Storage: R2StorageService,
  ) {}

  isR2Configured(): boolean {
    return this.r2Storage.isConfigured();
  }

  async list(user: AuthenticatedUser): Promise<HealthDocumentView[]> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const rows = await tx
          .select()
          .from(healthDocuments)
          .where(isNull(healthDocuments.deletedAt))
          .orderBy(desc(healthDocuments.createdAt));
        return rows.map(toView);
      },
    );
  }

  async createMetadata(
    user: AuthenticatedUser,
    input: {
      documentType: DocumentType;
      title: string;
      description?: string;
      mimeType: string;
      fileSize: number;
      checksumSha256: string;
      sourceType: 'PROVIDER_ISSUED' | 'PATIENT_ENTERED';
      providerName?: string;
      documentDate?: string;
    },
  ): Promise<HealthDocumentView> {
    if (!user.patientProfileId) {
      throw new ForbiddenException('Complete patient onboarding before uploading documents.');
    }

    const storageKey = `vault/${user.patientProfileId}/${Date.now()}-${input.checksumSha256.slice(0, 12)}`;

    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [created] = await tx
          .insert(healthDocuments)
          .values({
            patientId: user.patientProfileId!,
            documentType: input.documentType,
            title: input.title,
            description: input.description ?? null,
            storageKey,
            mimeType: input.mimeType,
            fileSize: input.fileSize,
            checksumSha256: input.checksumSha256.toLowerCase(),
            uploadedBy: user.id,
            sourceType: input.sourceType,
            providerName: input.providerName ?? null,
            documentDate: input.documentDate ?? null,
            uploadStatus: 'pending',
          })
          .returning();

        if (!created) throw new Error('Failed to save document metadata.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'DOCUMENT_UPLOAD_INITIATED',
          resourceType: 'health_document',
          resourceId: created.id,
          metadata: { documentType: input.documentType, mimeType: input.mimeType },
        });

        return toView(created);
      },
    );
  }

  async getDownloadUrl(user: AuthenticatedUser, id: string): Promise<SignedUrlResponse> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [doc] = await tx
          .select()
          .from(healthDocuments)
          .where(and(eq(healthDocuments.id, id), isNull(healthDocuments.deletedAt)))
          .limit(1);

        if (!doc) {
          throw new NotFoundException('Document not found or access denied.');
        }

        // Write audit event BEFORE returning signed download URL (fail-closed)
        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: doc.patientId,
          action: 'DOCUMENT_DOWNLOAD_URL_REQUESTED',
          resourceType: 'health_document',
          resourceId: doc.id,
          metadata: { documentType: doc.documentType },
        });

        const signed = await this.r2Storage.createPresignedDownloadUrl(doc.storageKey);
        return {
          url: signed.url,
          expiresInSeconds: signed.expiresInSeconds,
          documentId: doc.id,
        };
      },
    );
  }

  async getUploadUrl(user: AuthenticatedUser, id: string): Promise<SignedUrlResponse> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [doc] = await tx
          .select()
          .from(healthDocuments)
          .where(and(eq(healthDocuments.id, id), isNull(healthDocuments.deletedAt)))
          .limit(1);

        if (!doc) {
          throw new NotFoundException('Document not found or access denied.');
        }

        // Write audit event BEFORE returning signed upload URL (fail-closed)
        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: doc.patientId,
          action: 'DOCUMENT_UPLOAD_URL_REQUESTED',
          resourceType: 'health_document',
          resourceId: doc.id,
          metadata: { documentType: doc.documentType, mimeType: doc.mimeType },
        });

        const signed = await this.r2Storage.createPresignedUploadUrl({
          storageKey: doc.storageKey,
          mimeType: doc.mimeType,
          checksumSha256: doc.checksumSha256,
          fileSize: doc.fileSize,
        });
        return {
          url: signed.url,
          expiresInSeconds: signed.expiresInSeconds,
          documentId: doc.id,
        };
      },
    );
  }

  async completeUpload(user: AuthenticatedUser, id: string): Promise<HealthDocumentView> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [doc] = await tx
          .select()
          .from(healthDocuments)
          .where(and(eq(healthDocuments.id, id), isNull(healthDocuments.deletedAt)))
          .limit(1);

        if (!doc) {
          throw new NotFoundException('Document not found or access denied.');
        }

        const head = await this.r2Storage.headObject(doc.storageKey);
        if (!head.exists) {
          throw new BadRequestException('Document object has not been uploaded to private storage yet.');
        }
        if (typeof head.contentLength === 'number' && head.contentLength !== doc.fileSize) {
          throw new BadRequestException('Uploaded file size does not match declared metadata.');
        }

        const [updated] = await tx
          .update(healthDocuments)
          .set({ uploadStatus: 'uploaded' })
          .where(eq(healthDocuments.id, id))
          .returning();

        if (!updated) throw new NotFoundException('Document not found.');

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: doc.patientId,
          action: 'DOCUMENT_UPLOAD_COMPLETED',
          resourceType: 'health_document',
          resourceId: doc.id,
          metadata: { fileSize: doc.fileSize, mimeType: doc.mimeType },
        });

        return toView(updated);
      },
    );
  }

  /**
   * Soft-deletes a document to honor legal medical-record retention rules.
   */
  async softDelete(user: AuthenticatedUser, id: string): Promise<{ deleted: true; id: string }> {
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(healthDocuments)
          .where(and(eq(healthDocuments.id, id), isNull(healthDocuments.deletedAt)))
          .limit(1);

        if (!existing) {
          throw new NotFoundException('Document not found or access denied.');
        }

        await tx
          .update(healthDocuments)
          .set({ deletedAt: new Date() })
          .where(eq(healthDocuments.id, id));

        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: existing.patientId,
          action: 'DOCUMENT_SOFT_DELETED',
          resourceType: 'health_document',
          resourceId: existing.id,
        });

        return { deleted: true, id: existing.id };
      },
    );
  }
}
