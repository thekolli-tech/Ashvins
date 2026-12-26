import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { HealthDocumentView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { formatFileSize, pickAllowedDocument } from '../../src/services/document-picker';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function HealthVaultScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [docs, setDocs] = useState<HealthDocumentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listHealthDocuments()
      .then(setDocs)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const handleUploadPick = async () => {
    setUploadNotice(null);
    const picked = await pickAllowedDocument();
    if (picked.status === 'cancelled') return;
    if (picked.status === 'error') {
      setUploadNotice(picked.message);
      return;
    }

    const { file } = picked;
    const item: HealthDocumentView = {
      id: `local-${Date.now()}`,
      patientId: 'dev-preview-profile',
      documentType: 'lab_report',
      title: file.name,
      description: 'Selected locally — private cloud storage (R2) is not configured yet.',
      mimeType: file.mimeType,
      fileSize: file.size,
      checksumSha256: 'pending-cloud-upload',
      sourceType: 'PATIENT_ENTERED',
      providerName: null,
      documentDate: new Date().toISOString().slice(0, 10),
      uploadStatus: 'pending',
      createdAt: new Date().toISOString(),
    };
    setDocs((prev) => [item, ...prev]);
    setUploadNotice(
      `Selected "${file.name}" (${formatFileSize(file.size)}) locally. Cloud upload to private Cloudflare R2 storage is unavailable until R2 credentials are configured.`,
    );
  };

  return (
    <AppShell
      mode="patient"
      activeTab="vault"
      title={t.vault.title}
      subtitle={t.vault.privateNotice}
      rightAction={
        <Pressable accessibilityRole="button" onPress={() => void handleUploadPick()} style={styles.uploadBtn}>
          <Text style={styles.uploadBtnText}>+ Upload</Text>
        </Pressable>
      }
    >
      {uploadNotice ? (
        <DepthCard>
          <StatusPill label="Storage status" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>
            {uploadNotice}
          </Text>
        </DepthCard>
      ) : null}
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error && docs.length === 0 ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}
      {!loading && docs.length === 0 ? (
        <DepthCard>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t.vault.empty}</Text>
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 4 }]}>
            Click + Upload to add a prescription, lab report, scan, or bill (PDF or photo).
          </Text>
        </DepthCard>
      ) : null}
      {docs.map((d) => (
        <DepthCard key={d.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{d.title}</Text>
            <StatusPill
              label={d.uploadStatus === 'pending' ? 'local only' : d.uploadStatus}
              tone={d.uploadStatus === 'pending' ? 'warning' : 'success'}
            />
          </View>
          <Text style={[styles.meta, { color: theme.textMuted }]}>
            {d.documentType} · {d.documentDate ?? 'Undated'} · {Math.max(1, Math.round(d.fileSize / 1024))} KB
          </Text>
        </DepthCard>
      ))}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  uploadBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: brandColors.pulseOrange,
    justifyContent: 'center',
  },
  uploadBtnText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  card: { gap: 6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 16.5, fontWeight: '700', flex: 1 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 13 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
});
