import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { checkForApkUpdate, type UpdateCheckResult } from '../services/app-updater';
import {
  downloadAndVerifyApkUpdate,
  isNativeApkUpdaterAvailable,
  launchVerifiedApkInstaller,
  subscribeToApkDownloadProgress,
} from '../services/native-apk-updater';
import { useTheme } from '../services/theme-context';

export const CURRENT_ANDROID_VERSION_CODE = 16;
const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

type DownloadPhase = 'idle' | 'downloading' | 'ready' | 'permission_required' | 'error';

export function UpdatePrompt() {
  const { theme } = useTheme();
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [dismissedVersionCode, setDismissedVersionCode] = useState<number | null>(null);
  const [phase, setPhase] = useState<DownloadPhase>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const lastCheckAtRef = useRef(0);

  const runUpdateCheck = useCallback(async (force = false) => {
    if (Platform.OS !== 'android') return;
    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < UPDATE_CHECK_INTERVAL_MS) return;
    lastCheckAtRef.current = now;

    const res = await checkForApkUpdate({ currentVersionCode: CURRENT_ANDROID_VERSION_CODE }).catch(
      () => null,
    );
    if (res && (res.status === 'update_available' || res.status === 'mandatory_update')) {
      setResult(res);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void runUpdateCheck(true);

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void runUpdateCheck(false);
      }
    });
    const progressSub = subscribeToApkDownloadProgress((progress) => {
      setProgressPct(progress.percent);
    });

    return () => {
      appSub.remove();
      progressSub();
    };
  }, [runUpdateCheck]);

  if (!result || !result.manifest) return null;
  const manifest = result.manifest;
  const isMandatory = result.status === 'mandatory_update';
  if (!isMandatory && dismissedVersionCode === manifest.versionCode) return null;

  const handleDownloadAndInstall = async () => {
    if (!isNativeApkUpdaterAvailable()) {
      setPhase('error');
      setErrorMessage('In-app update installer is unavailable in this build.');
      return;
    }

    setErrorMessage(null);
    if (phase === 'ready' || phase === 'permission_required') {
      try {
        const installRes = await launchVerifiedApkInstaller();
        setPhase(installRes.status === 'permission_required' ? 'permission_required' : 'ready');
      } catch (err) {
        setPhase('error');
        setErrorMessage(err instanceof Error ? err.message : 'Unable to launch Android installer.');
      }
      return;
    }

    setPhase('downloading');
    setProgressPct(0);
    try {
      await downloadAndVerifyApkUpdate(manifest);
      setProgressPct(100);
      setPhase('ready');
      const installRes = await launchVerifiedApkInstaller();
      if (installRes.status === 'permission_required') {
        setPhase('permission_required');
      }
    } catch (err) {
      setPhase('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Update download was interrupted. Please retry.',
      );
    }
  };

  const buttonLabel =
    phase === 'downloading'
      ? `Downloading… ${progressPct}%`
      : phase === 'ready'
        ? 'Install update'
        : phase === 'permission_required'
          ? 'Open installer'
          : phase === 'error'
            ? 'Retry update'
            : 'Download update';

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => !isMandatory && setDismissedVersionCode(manifest.versionCode)}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>
            {isMandatory ? 'Update required' : 'Update available'}
          </Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Jiya One {manifest.versionName} (build {manifest.versionCode}) is available.
            {manifest.releaseNotes ? `\n\n${manifest.releaseNotes}` : ''}
          </Text>

          {phase === 'downloading' ? (
            <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
              <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
            </View>
          ) : null}

          {phase === 'permission_required' ? (
            <Text style={[styles.note, { color: brandColors.pulseOrange }]}>
              Allow Jiya One to install updates in Android settings, then tap Open installer.
            </Text>
          ) : null}

          {phase === 'error' && errorMessage ? (
            <Text style={[styles.note, { color: '#DC2626' }]}>{errorMessage}</Text>
          ) : null}

          <Text style={[styles.meta, { color: theme.textMuted }]}>
            SHA-256 verified inside app: {manifest.sha256.slice(0, 16)}…
          </Text>
          <Text style={[styles.note, { color: theme.textMuted }]}>
            Android may ask for system installation approval after the update is verified.
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={phase === 'downloading'}
            style={[styles.primaryBtn, phase === 'downloading' && styles.primaryBtnDisabled]}
            onPress={() => void handleDownloadAndInstall()}
          >
            <Text style={styles.primaryText}>{buttonLabel}</Text>
          </Pressable>

          {!isMandatory && phase !== 'downloading' ? (
            <Pressable
              accessibilityRole="button"
              style={styles.laterBtn}
              onPress={() => setDismissedVersionCode(manifest.versionCode)}
            >
              <Text style={[styles.laterText, { color: theme.textSecondary }]}>Later</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    gap: 10,
  },
  title: { fontFamily: fontFamilies.display, fontSize: 21, fontWeight: '700' },
  body: { fontFamily: fontFamilies.sans, fontSize: 15, lineHeight: 22 },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: brandColors.pulseOrange,
    borderRadius: 999,
  },
  meta: { fontFamily: fontFamilies.sans, fontSize: 12 },
  note: { fontFamily: fontFamilies.sans, fontSize: 12.5, lineHeight: 18 },
  primaryBtn: {
    marginTop: 8,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: brandColors.pulseOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: { opacity: 0.7 },
  primaryText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 15.5, fontWeight: '600' },
  laterBtn: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  laterText: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '600' },
});
