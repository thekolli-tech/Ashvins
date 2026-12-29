import { checkForApkUpdate, evaluateUpdate, validateVersionManifest } from './app-updater';

const validManifest = {
  packageId: 'com.genemax.ghealth',
  versionCode: 2,
  versionName: '0.2.0',
  minSupportedVersionCode: 1,
  apkUrl: 'https://releases.jiyaone.example/jiya-one-0.2.0.apk',
  sha256: '448219f0e9d14b25b9d8d9e2cc305f49eb4b80ecc8acaef78bb12aa44ca09f5c',
  releaseNotes: 'Firebase phone auth release',
  publishedAt: '2026-12-29T07:00:00.000Z',
};

describe('app-updater', () => {
  it('validates a well-formed HTTPS manifest with SHA-256 checksum', () => {
    expect(validateVersionManifest(validManifest)?.versionCode).toBe(2);
  });

  it('rejects non-HTTPS APK URLs, workflow pages, wrong packageId, or invalid SHA-256', () => {
    expect(validateVersionManifest({ ...validManifest, apkUrl: 'http://insecure/app.apk' })).toBeNull();
    expect(
      validateVersionManifest({
        ...validManifest,
        apkUrl: 'https://github.com/thekolli-tech/Ashvins/actions/runs/52469785257',
      }),
    ).toBeNull();
    expect(
      validateVersionManifest({ ...validManifest, apkUrl: 'https://example.com/not-an-apk' }),
    ).toBeNull();
    expect(validateVersionManifest({ ...validManifest, packageId: 'com.evil.app' })).toBeNull();
    expect(validateVersionManifest({ ...validManifest, sha256: 'not-a-sha256' })).toBeNull();
  });

  it('handles HTTP errors, invalid manifests, and network failures safely', async () => {
    const httpErrFetch = jest.fn().mockResolvedValue({ ok: false, status: 503 }) as unknown as typeof fetch;
    await expect(
      checkForApkUpdate({
        manifestUrl: 'https://releases.jiyaone.example/manifest.json',
        currentVersionCode: 1,
        fetchFn: httpErrFetch,
      }),
    ).resolves.toMatchObject({ status: 'unavailable', reason: 'Update server returned HTTP 503.' });

    const badJsonFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ broken: true }),
    }) as unknown as typeof fetch;
    await expect(
      checkForApkUpdate({
        manifestUrl: 'https://releases.jiyaone.example/manifest.json',
        currentVersionCode: 1,
        fetchFn: badJsonFetch,
      }),
    ).resolves.toMatchObject({ status: 'unavailable' });

    const netErrFetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    await expect(
      checkForApkUpdate({
        manifestUrl: 'https://releases.jiyaone.example/manifest.json',
        currentVersionCode: 1,
        fetchFn: netErrFetch,
      }),
    ).resolves.toMatchObject({ status: 'unavailable', reason: 'Unable to reach update server.' });
  });

  it('classifies up-to-date, optional update, and mandatory update', () => {
    expect(evaluateUpdate(2, validManifest).status).toBe('up_to_date');
    expect(evaluateUpdate(1, validManifest).status).toBe('update_available');
    expect(
      evaluateUpdate(1, { ...validManifest, minSupportedVersionCode: 2 }).status,
    ).toBe('mandatory_update');
  });

  it('fails safely when manifest URL is missing or non-HTTPS', async () => {
    await expect(
      checkForApkUpdate({ manifestUrl: '', currentVersionCode: 1 }),
    ).resolves.toMatchObject({ status: 'unavailable' });

    await expect(
      checkForApkUpdate({ manifestUrl: 'http://insecure/manifest.json', currentVersionCode: 1 }),
    ).resolves.toMatchObject({ status: 'unavailable' });
  });

  it('returns update_available when remote HTTPS manifest has newer versionCode', async () => {
    const fakeFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => validManifest,
    }) as unknown as typeof fetch;

    const result = await checkForApkUpdate({
      manifestUrl: 'https://releases.jiyaone.example/manifest.json',
      currentVersionCode: 1,
      fetchFn: fakeFetch,
    });
    expect(result.status).toBe('update_available');
    expect(result.manifest?.sha256).toBe(validManifest.sha256);
  });
});
