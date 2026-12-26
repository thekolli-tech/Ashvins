import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const MAX_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes max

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
  }): Promise<{ url: string; expiresInSeconds: number }> {
    const client = this.getClient();
    const ttl = this.resolveTtl();
    const cmd = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: params.storageKey,
      ContentType: params.mimeType,
      Metadata: { sha256: params.checksumSha256.toLowerCase() },
    });
    const url = await getSignedUrl(client, cmd, { expiresIn: ttl });
    return { url, expiresInSeconds: ttl };
  }
}
