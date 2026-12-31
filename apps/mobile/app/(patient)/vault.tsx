import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type {
  DocumentType,
  GuardianInvitationView,
  HealthDocumentView,
} from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { isPreviewOtpEnabled, useAuth } from '../../src/services/auth-context';
import {
  formatFileSize,
  MAX_DOCUMENT_SIZE_BYTES,
  pickAllowedDocument,
} from '../../src/services/document-picker';
import {
  buildUnifiedHistoryTimeline,
  type UnifiedHistoryItem,
} from '../../src/services/medical-history';
import { sha256Hex } from '../../src/services/sha256';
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

type AllowedMime = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

export default function HealthVaultScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const { isDevPreview } = useAuth();
  const [docs, setDocs] = useState<HealthDocumentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{
    tone: 'success' | 'warning' | 'danger';
    label: string;
    message: string;
  } | null>(null);
  const [category, setCategory] = useState<'all' | DocumentType>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'vault' | 'timeline'>('vault');
  const [timeline, setTimeline] = useState<UnifiedHistoryItem[]>([]);
  const [shareDoc, setShareDoc] = useState<HealthDocumentView | null>(null);
  const [guardians, setGuardians] = useState<GuardianInvitationView[]>([]);
  const [sharingBusy, setSharingBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      mobileApiClient.listHealthDocuments(),
      mobileApiClient.listMedicinePlans().catch(() => []),
      mobileApiClient.listAppointments().catch(() => []),
    ])
      .then(([list, meds, apts]) => {
        setDocs(list);
        setTimeline(buildUnifiedHistoryTimeline({ medicines: meds, appointments: apts, documents: list }));
        setError(null);
      })
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const openShareSheet = async (doc: HealthDocumentView) => {
    setShareDoc(doc);
    try {
      const list = await mobileApiClient.listGuardianRelationships();
      setGuardians(list.filter((g) => g.status === 'active' && Boolean(g.guardianUserId)));
    } catch {
      setGuardians([]);
    }
  };

  const grantDocumentConsent = async (guardian: GuardianInvitationView) => {
    if (!shareDoc || !guardian.guardianUserId || sharingBusy) return;
    setSharingBusy(true);
    try {
      await mobileApiClient.createConsentGrant({
        granteeUserId: guardian.guardianUserId,
        resourceType: 'health_document',
        resourceId: shareDoc.id,
        permission: 'VIEW_DOCUMENTS',
        purpose: `Shared "${shareDoc.title}" from Health Vault`,
      });
      setShareDoc(null);
      setUploadNotice({
        tone: 'success',
        label: 'Consent granted',
        message: `"${shareDoc.title}" is now shared with ${guardian.relationship}. You can revoke access anytime.`,
      });
    } catch (err: unknown) {
      setUploadNotice({
        tone: 'danger',
        label: 'Share failed',
        message: err instanceof Error ? err.message : 'Unable to grant consent right now.',
      });
      setShareDoc(null);
    } finally {
      setSharingBusy(false);
    }
  };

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
    if (uploading) return;
    setUploadNotice(null);

    const picked = await pickAllowedDocument();
    if (picked.status === 'cancelled') return;
    if (picked.status === 'error') {
      setUploadNotice({ tone: 'danger', label: 'File rejected', message: picked.message });
      return;
    }

    const { file } = picked;
    const documentType: DocumentType = category === 'all' ? 'lab_report' : category;

    // Preview-only fallback when running with preview OTP outside production auth.
    if (isDevPreview && isPreviewOtpEnabled) {
      const item: HealthDocumentView = {
        id: `local-${Date.now()}`,
        patientId: 'dev-preview-profile',
        documentType,
        title: file.name,
        description: 'Selected locally in preview mode.',
        mimeType: file.mimeType,
        fileSize: file.size,
        checksumSha256: 'preview-local',
        sourceType: 'PATIENT_ENTERED',
        providerName: null,
        documentDate: new Date().toISOString().slice(0, 10),
        uploadStatus: 'pending',
        createdAt: new Date().toISOString(),
      };
      setDocs((prev) => [item, ...prev]);
      setUploadNotice({
        tone: 'warning',
        label: 'Preview mode',
        message: `Selected "${file.name}" (${formatFileSize(file.size)}) locally. Sign in with a real account to upload to private encrypted storage.`,
      });
      return;
    }

    setUploading(true);
    let createdDocId: string | null = null;
    try {
      const fileResp = await fetch(file.uri);
      const buffer = await fileResp.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      if (bytes.byteLength === 0) {
        throw new Error('The selected file appears to be empty.');
      }
      if (bytes.byteLength > MAX_DOCUMENT_SIZE_BYTES) {
        throw new Error('File exceeds the 10 MB limit. Please select a smaller document.');
      }

      const checksumSha256 = sha256Hex(bytes);
      const title = file.name.trim().slice(0, 120) || 'Health document';

      const meta = await mobileApiClient.createHealthDocumentMetadata({
        documentType,
        title,
        mimeType: file.mimeType as AllowedMime,
        fileSize: bytes.byteLength,
        checksumSha256,
        sourceType: 'PATIENT_ENTERED',
        documentDate: new Date().toISOString().slice(0, 10),
      });
      createdDocId = meta.id;

      const signedUpload = await mobileApiClient.getHealthDocumentUploadUrl(meta.id);
      const putResp = await fetch(signedUpload.url, {
        method: 'PUT',
        headers: {
          'Content-Type': file.mimeType,
        },
        body: bytes,
      });

      if (!putResp.ok) {
        throw new Error(`Private storage rejected the upload (HTTP ${putResp.status}).`);
      }

      const completed = await mobileApiClient.completeHealthDocumentUpload(meta.id);
      setDocs((prev) => [completed, ...prev.filter((d) => d.id !== completed.id)]);
      setError(null);
      setUploadNotice({
        tone: 'success',
        label: 'Uploaded securely',
        message: `"${completed.title}" (${formatFileSize(completed.fileSize)}) is now stored privately in your Health Vault.`,
      });
    } catch (err: unknown) {
      if (createdDocId) {
        await mobileApiClient.deleteHealthDocument(createdDocId).catch(() => undefined);
      }
      setUploadNotice({
        tone: 'danger',
        label: 'Upload failed',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to upload document right now. Please check your connection and try again.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: HealthDocumentView) => {
    if (busyDocId || doc.uploadStatus !== 'uploaded') return;
    setBusyDocId(doc.id);
    setUploadNotice(null);
    try {
      const signed = await mobileApiClient.getHealthDocumentDownloadUrl(doc.id);
      await Linking.openURL(signed.url);
    } catch (err: unknown) {
      setUploadNotice({
        tone: 'danger',
        label: 'Download failed',
        message: err instanceof Error ? err.message : 'Unable to open this document right now.',
      });
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDelete = async (doc: HealthDocumentView) => {
    if (busyDocId) return;
    if (doc.id.startsWith('local-')) {
      setDocs((prev) => prev.filter((item) => item.id !== doc.id));
      return;
    }
    setBusyDocId(doc.id);
    setUploadNotice(null);
    try {
      await mobileApiClient.deleteHealthDocument(doc.id);
      setDocs((prev) => prev.filter((item) => item.id !== doc.id));
      setUploadNotice({
        tone: 'success',
        label: 'Removed',
        message: `"${doc.title}" was removed from your Health Vault.`,
      });
    } catch (err: unknown) {
      setUploadNotice({
        tone: 'danger',
        label: 'Delete failed',
        message: err instanceof Error ? err.message : 'Unable to delete this document right now.',
      });
    } finally {
      setBusyDocId(null);
    }
  };

  return (
    <AppShell
      mode="patient"
      activeTab="vault"
      title={t.vault.title}
      subtitle={t.vault.privateNotice}
      rightAction={
        <Pressable
          accessibilityRole="button"
          disabled={uploading}
          onPress={() => void handleUploadPick()}
          style={[styles.uploadBtn, uploading && styles.uploadBtnDisabled]}
        >
          {uploading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.uploadBtnText}>+ Upload</Text>
          )}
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
        {(['vault', 'timeline'] as const).map((m) => {
          const active = viewMode === m;
          return (
            <Pressable
              key={m}
              onPress={() => setViewMode(m)}
              style={[
                styles.catChip,
                {
                  backgroundColor: active ? theme.text : theme.surface,
                  borderColor: active ? theme.text : theme.border,
                },
              ]}
            >
              <Text style={[styles.catText, { color: active ? theme.bg : theme.textSecondary }]}>
                {m === 'vault' ? 'Documents' : 'History timeline'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {viewMode === 'timeline' ? (
        timeline.length === 0 ? (
          <View style={[styles.emptyState, { borderColor: theme.border }]}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No history yet</Text>
            <Text style={[styles.emptySub, { color: theme.textMuted }]}>
              Your medicines, visits, and Health Vault documents will appear here chronologically.
            </Text>
          </View>
        ) : (
          <View style={[styles.library, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            {timeline.map((item, idx) => (
              <View
                key={item.id}
                style={[styles.docRow, idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}
              >
                <View style={styles.docMain}>
                  <View style={[styles.typeBadge, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                    <Text style={[styles.typeText, { color: brandColors.pulseOrange }]}>
                      {item.kind === 'medicine' ? 'MED' : item.kind === 'appointment' ? 'VIS' : 'DOC'}
                    </Text>
                  </View>
                  <View style={styles.docCopy}>
                    <Text numberOfLines={1} style={[styles.docTitle, { color: theme.text }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.docMeta, { color: theme.textMuted }]}>
                      {item.subtitle} · {item.timestamp.slice(0, 10)}
                    </Text>
                  </View>
                  <StatusPill label={item.status} tone="neutral" />
                </View>
              </View>
            ))}
          </View>
        )
      ) : (
      <>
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
        <View
          style={[
            styles.noticeBanner,
            {
              borderColor:
                uploadNotice.tone === 'success'
                  ? 'rgba(16,185,129,0.35)'
                  : uploadNotice.tone === 'danger'
                    ? 'rgba(239,68,68,0.35)'
                    : 'rgba(245,158,11,0.35)',
              backgroundColor: theme.surfaceAlt,
            },
          ]}
        >
          <StatusPill label={uploadNotice.label} tone={uploadNotice.tone} />
          <Text style={[styles.body, { color: theme.textSecondary }]}>{uploadNotice.message}</Text>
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
          {filtered.map((d, idx) => {
            const isBusy = busyDocId === d.id;
            const isUploaded = d.uploadStatus === 'uploaded';
            return (
              <View
                key={d.id}
                style={[styles.docRow, idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}
              >
                <View style={styles.docMain}>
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
                    label={isUploaded ? 'private' : d.id.startsWith('local-') ? 'local only' : d.uploadStatus}
                    tone={isUploaded ? 'success' : 'warning'}
                  />
                </View>

                <View style={styles.docActions}>
                  {isUploaded ? (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        disabled={Boolean(busyDocId)}
                        onPress={() => void handleDownload(d)}
                        style={[styles.actionBtn, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}
                      >
                        <Text style={[styles.actionText, { color: theme.text }]}>
                          {isBusy ? 'Opening…' : 'Open'}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={Boolean(busyDocId)}
                        onPress={() => void openShareSheet(d)}
                        style={[styles.actionBtn, { borderColor: brandColors.pulseOrange, backgroundColor: theme.surfaceAlt }]}
                      >
                        <Text style={[styles.actionText, { color: brandColors.pulseOrange }]}>Share</Text>
                      </Pressable>
                    </>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    disabled={Boolean(busyDocId)}
                    onPress={() => void handleDelete(d)}
                    style={[styles.actionBtn, styles.deleteBtn]}
                  >
                    <Text style={styles.deleteText}>{isBusy ? 'Working…' : 'Delete'}</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
      </>
      )}

      <Modal visible={Boolean(shareDoc)} transparent animationType="fade" onRequestClose={() => setShareDoc(null)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(15,17,21,0.5)', justifyContent: 'center', padding: 20 }}
          onPress={() => setShareDoc(null)}
        >
          <Pressable
            style={{ backgroundColor: theme.surface, borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: theme.border }}
            onPress={() => undefined}
          >
            <Text style={[styles.docTitle, { color: theme.text }]}>Share document via consent</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Choose an active family guardian to grant read-only access to “{shareDoc?.title}”.
            </Text>
            {guardians.length === 0 ? (
              <Text style={[styles.docMeta, { color: theme.textMuted }]}>
                No active guardians connected yet. Invite a guardian first.
              </Text>
            ) : (
              guardians.map((g) => (
                <Pressable
                  key={g.id}
                  disabled={sharingBusy}
                  onPress={() => void grantDocumentConsent(g)}
                  style={[styles.actionBtn, { borderColor: brandColors.pulseOrange, backgroundColor: theme.surfaceAlt, paddingVertical: 10 }]}
                >
                  <Text style={[styles.actionText, { color: theme.text }]}>
                    Grant VIEW_DOCUMENTS to {g.relationship}
                  </Text>
                </Pressable>
              ))
            )}
            <Pressable onPress={() => setShareDoc(null)} style={{ alignSelf: 'flex-end', padding: 6 }}>
              <Text style={[styles.actionText, { color: theme.textMuted }]}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  uploadBtn: {
    height: 36,
    minWidth: 88,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: brandColors.pulseOrange,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadBtnDisabled: { opacity: 0.7 },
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
  docRow: { gap: 10, padding: 14 },
  docMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  typeBadge: { width: 42, height: 42, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  typeText: { fontFamily: fontFamilies.display, fontSize: 10.5, fontWeight: '700' },
  docCopy: { flex: 1, gap: 2 },
  docTitle: { fontFamily: fontFamilies.display, fontSize: 15, fontWeight: '600' },
  docMeta: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
  docActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  actionBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  actionText: { fontFamily: fontFamilies.display, fontSize: 12, fontWeight: '600' },
  deleteBtn: { borderColor: 'rgba(239,68,68,0.3)', backgroundColor: 'rgba(239,68,68,0.08)' },
  deleteText: { fontFamily: fontFamilies.display, fontSize: 12, fontWeight: '600', color: '#DC2626' },
});
