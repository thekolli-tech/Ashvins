import { useEffect, useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { checkForApkUpdate, type UpdateCheckResult } from '../services/app-updater';
import { useTheme } from '../services/theme-context';

export const CURRENT_ANDROID_VERSION_CODE = 2;

export function UpdatePrompt() {
  const { theme } = useTheme();
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    void checkForApkUpdate({ currentVersionCode: CURRENT_ANDROID_VERSION_CODE }).then((res) => {
      if (!active) return;
      if (res.status === 'update_available' || res.status === 'mandatory_update') {
        setResult(res);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!result || !result.manifest) return null;
  const isMandatory = result.status === 'mandatory_update';
  if (dismissed && !isMandatory) return null;

  const { manifest } = result;

  const handleInstall = () => {
    if (!manifest.apkUrl.startsWith('https://')) return;
    void Linking.openURL(manifest.apkUrl);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => !isMandatory && setDismissed(true)}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>
            {isMandatory ? 'Update required' : 'Update available'}
          </Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Jiya One {manifest.versionName} (build {manifest.versionCode}) is available.
            {manifest.releaseNotes ? `\n\n${manifest.releaseNotes}` : ''}
          </Text>
          <Text style={[styles.meta, { color: theme.textMuted }]}>
            SHA-256: {manifest.sha256.slice(0, 16)}…
          </Text>
          <Text style={[styles.note, { color: theme.textMuted }]}>
            Android will ask you to confirm installation after downloading.
          </Text>

          <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={handleInstall}>
            <Text style={styles.primaryText}>Download update</Text>
          </Pressable>

          {!isMandatory ? (
            <Pressable accessibilityRole="button" style={styles.laterBtn} onPress={() => setDismissed(true)}>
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
  primaryText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 15.5, fontWeight: '600' },
  laterBtn: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  laterText: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '600' },
});
