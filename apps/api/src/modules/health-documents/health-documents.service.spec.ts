import type { AuditService } from '../audit/audit.service';
import type { DatabaseService } from '../database/database.service';
import { HealthDocumentsService } from './health-documents.service';
import { R2StorageService } from './r2-storage.service';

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
});
