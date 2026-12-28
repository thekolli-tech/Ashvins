import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { DocumentType, HealthDocumentView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { formatFileSize, pickAllowedDocument } from '../../src/services/document-picker';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, StatusPill } from '../../src/components/AppShell';
import { SkeletonBlock } from '../../src/components/Motion';

const CATEGORIES: Array<{ id: 'all' | DocumentType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'lab_report', label: 'Lab reports' },
  { id: 'prescription', label: 'Prescriptions' },
  { id: 'scan_report', label: 'Scans' },
  { id: 'bill', label: 'Bills' },
];

export default function HealthVaultScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [docs, setDocs] = useState<HealthDocumentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [category, setCategory] = useState<'all' | DocumentType>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    mobileApiClient
      .listHealthDocuments()
      .then(setDocs)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      if (category !== 'all' && d.documentType !== category) return false;
      if (q && !d.title.toLowerCase().includes(q) && !(d.providerName ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [docs, category, query]);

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
      documentType: category === 'all' ? 'lab_report' : category,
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
      {/* Search & Category Library Bar */}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search documents by name or provider…"
        placeholderTextColor={theme.textMuted}
        style={[
          styles.searchInput,
          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined,
        ]}
      />

      <View style={styles.catRow}>
        {CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <Pressable
              key={cat.id}
              onPress={() => setCategory(cat.id)}
              style={[
                styles.catChip,
                {
                  backgroundColor: active ? brandColors.pulseOrange : theme.surface,
                  borderColor: active ? brandColors.pulseOrange : theme.border,
                },
              ]}
            >
              <Text style={[styles.catText, { color: active ? '#FFFFFF' : theme.textSecondary }]}>
                {cat.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {uploadNotice ? (
        <View style={[styles.noticeBanner, { borderColor: 'rgba(245,158,11,0.35)', backgroundColor: theme.surfaceAlt }]}>
          <StatusPill label="Storage status" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary }]}>{uploadNotice}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBlock height={68} />
          <SkeletonBlock height={68} />
        </View>
      ) : null}

      {error && docs.length === 0 ? (
        <View style={[styles.noticeBanner, { borderColor: 'rgba(245,158,11,0.35)', backgroundColor: theme.surfaceAlt }]}>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary }]}>{error}</Text>
        </View>
      ) : null}

      {!loading && filtered.length === 0 ? (
        <View style={[styles.emptyState, { borderColor: theme.border }]}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>{t.vault.empty}</Text>
          <Text style={[styles.emptySub, { color: theme.textMuted }]}>
            PDF, PNG, JPEG, or WebP up to 10 MB. Files remain private and consent-gated.
          </Text>
        </View>
      ) : null}

      {/* Structured Document Library Table/Rows */}
      {!loading && filtered.length > 0 ? (
        <View style={[styles.library, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {filtered.map((d, idx) => (
            <View
              key={d.id}
              style={[styles.docRow, idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}
            >
              <View style={[styles.typeBadge, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <Text style={[styles.typeText, { color: theme.textMuted }]}>
                  {d.mimeType.includes('pdf') ? 'PDF' : 'IMG'}
                </Text>
              </View>
              <View style={styles.docCopy}>
                <Text numberOfLines={1} style={[styles.docTitle, { color: theme.text }]}>
                  {d.title}
                </Text>
                <Text style={[styles.docMeta, { color: theme.textMuted }]}>
                  {d.documentType.replace('_', ' ')} · {d.documentDate ?? 'Undated'} · {formatFileSize(d.fileSize)}
                </Text>
              </View>
              <StatusPill
                label={d.uploadStatus === 'pending' ? 'local only' : d.uploadStatus}
                tone={d.uploadStatus === 'pending' ? 'warning' : 'success'}
              />
            </View>
          ))}
        </View>
      ) : null}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  uploadBtn: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: brandColors.pulseOrange, justifyContent: 'center' },
  uploadBtnText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  searchInput: { minHeight: 44, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontFamily: fontFamilies.sans, fontSize: 14 },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  catText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  noticeBanner: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  body: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 19 },
  skeletonWrap: { gap: 10 },
  emptyState: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 20, paddingVertical: 38, paddingHorizontal: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  emptySub: { fontFamily: fontFamilies.sans, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  library: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  typeBadge: { width: 42, height: 42, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  typeText: { fontFamily: fontFamilies.display, fontSize: 10.5, fontWeight: '700' },
  docCopy: { flex: 1, gap: 2 },
  docTitle: { fontFamily: fontFamilies.display, fontSize: 15, fontWeight: '600' },
  docMeta: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
});
