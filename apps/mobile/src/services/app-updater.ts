/**
 * Native Android APK update checker for JIYA ONE.
 *
 * Security & Platform Rules:
 * - Only accepts HTTPS manifest and APK download URLs.
 * - Requires a valid 64-character SHA-256 checksum in the manifest.
 * - Never performs silent installation bypasses on ordinary consumer Android
 *   devices (standard Android package installer requires user approval).
 */

export interface AppVersionManifest {
  packageId: string;
  versionCode: number;
  versionName: string;
  minSupportedVersionCode: number;
  apkUrl: string;
  sha256: string;
  releaseNotes: string;
  publishedAt: string;
}

export interface UpdateCheckResult {
  status: 'up_to_date' | 'update_available' | 'mandatory_update' | 'unavailable';
  manifest?: AppVersionManifest;
  reason?: string;
}

const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;
const EXPECTED_PACKAGE_ID = 'com.genemax.ghealth';

export const DEFAULT_UPDATE_MANIFEST_URL =
  'https://github.com/thekolli-tech/Ashvins/releases/latest/download/version-manifest.json';

function isDirectApkHttpsUrl(url: string): boolean {
  if (!url.startsWith('https://')) return false;
  if (url.includes('/actions/runs/')) return false;
  try {
    const parsed = new URL(url);
    return parsed.pathname.toLowerCase().endsWith('.apk');
  } catch {
    return false;
  }
}

export function validateVersionManifest(raw: unknown): AppVersionManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;

  if (m.packageId !== EXPECTED_PACKAGE_ID) return null;
  if (typeof m.versionCode !== 'number' || !Number.isInteger(m.versionCode) || m.versionCode <= 0) {
    return null;
  }
  if (typeof m.versionName !== 'string' || m.versionName.trim().length === 0) return null;
  if (
    typeof m.minSupportedVersionCode !== 'number' ||
    !Number.isInteger(m.minSupportedVersionCode) ||
    m.minSupportedVersionCode < 0
  ) {
    return null;
  }
  if (typeof m.apkUrl !== 'string' || !isDirectApkHttpsUrl(m.apkUrl)) return null;
  if (typeof m.sha256 !== 'string' || !SHA256_HEX_RE.test(m.sha256)) return null;

  return {
    packageId: m.packageId,
    versionCode: m.versionCode,
    versionName: m.versionName.trim(),
    minSupportedVersionCode: m.minSupportedVersionCode,
    apkUrl: m.apkUrl,
    sha256: m.sha256.toLowerCase(),
    releaseNotes: typeof m.releaseNotes === 'string' ? m.releaseNotes : '',
    publishedAt: typeof m.publishedAt === 'string' ? m.publishedAt : '',
  };
}

export function evaluateUpdate(
  currentVersionCode: number,
  manifest: AppVersionManifest,
): UpdateCheckResult {
  if (currentVersionCode < manifest.minSupportedVersionCode) {
    return { status: 'mandatory_update', manifest };
  }
  if (manifest.versionCode > currentVersionCode) {
    return { status: 'update_available', manifest };
  }
  return { status: 'up_to_date', manifest };
}

export async function checkForApkUpdate(params: {
  manifestUrl?: string;
  currentVersionCode: number;
  fetchFn?: typeof fetch;
}): Promise<UpdateCheckResult> {
  const rawUrl =
    params.manifestUrl !== undefined
      ? params.manifestUrl
      : (process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL ?? DEFAULT_UPDATE_MANIFEST_URL);
  const url = rawUrl.trim();
  if (!url) {
    return { status: 'unavailable', reason: 'Update manifest URL is not configured.' };
  }
  if (!url.startsWith('https://')) {
    return { status: 'unavailable', reason: 'Update manifest URL must use HTTPS.' };
  }

  const doFetch = params.fetchFn ?? fetch;
  try {
    const res = await doFetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!res.ok) {
      return { status: 'unavailable', reason: `Update server returned HTTP ${res.status}.` };
    }
    const parsed = validateVersionManifest(await res.json());
    if (!parsed) {
      return { status: 'unavailable', reason: 'Update manifest failed integrity validation.' };
    }
    return evaluateUpdate(params.currentVersionCode, parsed);
  } catch {
    return { status: 'unavailable', reason: 'Unable to reach update server.' };
  }
}
