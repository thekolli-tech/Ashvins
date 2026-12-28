import type { AuditService } from '../audit/audit.service';
import type { DatabaseService } from '../database/database.service';
import { HealthDocumentsService } from './health-documents.service';
import { MAX_VAULT_FILE_SIZE_BYTES, R2StorageService } from './r2-storage.service';

describe('HealthDocumentsService R2 privacy safeguards', () => {
  it('reports R2 unconfigured when private credentials are absent', () => {
    const r2 = new R2StorageService();
    const service = new HealthDocumentsService({} as DatabaseService, {} as AuditService, r2);
    expect(service.isR2Configured()).toBe(false);
  });

  it('fails closed when attempting to sign a download URL without R2 credentials', async () => {
    const r2 = new R2StorageService();
    await expect(r2.createPresignedDownloadUrl('vault/test/file.pdf')).rejects.toThrow(
      /not configured/,
    );
  });

  it('fails closed when attempting to sign an upload URL without R2 credentials', async () => {
    const r2 = new R2StorageService();
    await expect(
      r2.createPresignedUploadUrl({
        storageKey: 'vault/test/file.pdf',
        mimeType: 'application/pdf',
        checksumSha256: 'a'.repeat(64),
        fileSize: 1024,
      }),
    ).rejects.toThrow(/not configured/);
  });

  it('rejects unsupported MIME types before touching R2', () => {
    const r2 = new R2StorageService();
    expect(() => r2.validateUploadConstraints('text/html', 512)).toThrow(/Unsupported document type/);
    expect(() => r2.validateUploadConstraints('application/x-msdownload', 512)).toThrow(
      /Unsupported document type/,
    );
  });

  it('rejects files exceeding 10 MB or with zero/negative size', () => {
    const r2 = new R2StorageService();
    expect(() => r2.validateUploadConstraints('application/pdf', 0)).toThrow(/File size/);
    expect(() =>
      r2.validateUploadConstraints('image/png', MAX_VAULT_FILE_SIZE_BYTES + 1),
    ).toThrow(/File size/);
    expect(() => r2.validateUploadConstraints('image/webp', 2048)).not.toThrow();
  });

  it('fails closed on headObject when R2 credentials are absent', async () => {
    const r2 = new R2StorageService();
    await expect(r2.headObject('vault/test/file.pdf')).rejects.toThrow(/not configured/);
  });
});
