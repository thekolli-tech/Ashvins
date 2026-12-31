import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const MAX_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes max
export const MAX_VAULT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_VAULT_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

@Injectable()
export class R2StorageService {
  private client: S3Client | null = null;

  isConfigured(): boolean {
    return Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET_NAME,
    );
  }

  private getClient(): S3Client {
    if (this.client) return this.client;
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Private Cloudflare R2 storage is not configured (R2_* env vars missing).',
      );
    }

    const endpoint =
      process.env.R2_ENDPOINT ??
      `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;

    this.client = new S3Client({
      region: process.env.R2_REGION ?? 'auto',
      endpoint,
      forcePathStyle: true,
      // Avoid AWS SDK v3.729+ auto CRC32 checksum headers that break Cloudflare R2 presigned PUT URLs.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
    return this.client;
  }

  private resolveTtl(): number {
    const requested = Number(process.env.R2_SIGNED_URL_TTL_SECONDS ?? MAX_SIGNED_URL_TTL_SECONDS);
    if (!Number.isFinite(requested) || requested <= 0) return MAX_SIGNED_URL_TTL_SECONDS;
    return Math.min(Math.floor(requested), MAX_SIGNED_URL_TTL_SECONDS);
  }

  validateUploadConstraints(mimeType: string, fileSize?: number): void {
    if (!ALLOWED_VAULT_MIME_TYPES.has(mimeType.toLowerCase())) {
      throw new BadRequestException(
        `Unsupported document type "${mimeType}". Allowed: PDF, PNG, JPEG, WebP.`,
      );
    }
    if (typeof fileSize === 'number' && (fileSize <= 0 || fileSize > MAX_VAULT_FILE_SIZE_BYTES)) {
      throw new BadRequestException(
        `File size must be between 1 byte and ${MAX_VAULT_FILE_SIZE_BYTES} bytes (10 MB).`,
      );
    }
  }

  async createPresignedDownloadUrl(storageKey: string): Promise<{ url: string; expiresInSeconds: number }> {
    const client = this.getClient();
    const ttl = this.resolveTtl();
    const cmd = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: storageKey,
    });
    const url = await getSignedUrl(client, cmd, { expiresIn: ttl });
    return { url, expiresInSeconds: ttl };
  }

  async createPresignedUploadUrl(params: {
    storageKey: string;
    mimeType: string;
    checksumSha256: string;
    fileSize?: number;
  }): Promise<{ url: string; expiresInSeconds: number }> {
    this.validateUploadConstraints(params.mimeType, params.fileSize);
    const client = this.getClient();
    const ttl = this.resolveTtl();
    const cmd = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: params.storageKey,
      ContentType: params.mimeType,
    });
    const url = await getSignedUrl(client, cmd, { expiresIn: ttl });
    return { url, expiresInSeconds: ttl };
  }

  async headObject(storageKey: string): Promise<{ exists: boolean; contentLength?: number; contentType?: string }> {
    const client = this.getClient();
    try {
      const res = await client.send(
        new HeadObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME!,
          Key: storageKey,
        }),
      );
      return {
        exists: true,
        contentLength: res.ContentLength,
        contentType: res.ContentType,
      };
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && '$metadata' in err
          ? (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
          : undefined;
      if (status === 404) {
        return { exists: false };
      }
      throw err;
    }
  }

  async deleteObject(storageKey: string): Promise<{ deleted: boolean }> {
    const client = this.getClient();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
        Key: storageKey,
      }),
    );
    return { deleted: true };
  }
}
