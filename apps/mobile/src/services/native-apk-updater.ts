import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import type { AppVersionManifest } from './app-updater';

export interface ApkDownloadProgress {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

interface NativeApkUpdaterInterface {
  getInstalledAppVersion(): Promise<{
    packageName: string;
    versionCode: number;
    versionName: string;
  }>;
  downloadAndVerifyApk(
    apkUrl: string,
    expectedSha256: string,
    expectedPackageId: string,
    expectedVersionCode: number,
  ): Promise<{ status: 'ready'; path: string; sha256: string }>;
  installVerifiedApk(): Promise<{ status: 'permission_required' | 'installer_opened' }>;
}

const nativeUpdater: NativeApkUpdaterInterface | undefined =
  Platform.OS === 'android'
    ? (NativeModules.JiyaApkUpdater as NativeApkUpdaterInterface | undefined)
    : undefined;

export function isNativeApkUpdaterAvailable(): boolean {
  return Boolean(nativeUpdater);
}

export function subscribeToApkDownloadProgress(
  listener: (progress: ApkDownloadProgress) => void,
): () => void {
  if (!nativeUpdater) return () => undefined;
  try {
    const emitter = new NativeEventEmitter(NativeModules.JiyaApkUpdater);
    const sub = emitter.addListener('JiyaApkUpdateProgress', listener);
    return () => {
      try {
        sub.remove();
      } catch {
        // ignore removal errors
      }
    };
  } catch {
    return () => undefined;
  }
}

export async function downloadAndVerifyApkUpdate(
  manifest: AppVersionManifest,
): Promise<{ status: 'ready'; path: string; sha256: string }> {
  if (!nativeUpdater) {
    throw new Error('In-app APK updater is unavailable on this platform.');
  }
  return nativeUpdater.downloadAndVerifyApk(
    manifest.apkUrl,
    manifest.sha256,
    manifest.packageId,
    manifest.versionCode,
  );
}

export async function launchVerifiedApkInstaller(): Promise<{
  status: 'permission_required' | 'installer_opened';
}> {
  if (!nativeUpdater) {
    throw new Error('Android package installer handoff is unavailable on this platform.');
  }
  return nativeUpdater.installVerifiedApk();
}
