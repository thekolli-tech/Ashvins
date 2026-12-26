import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { HealthDocumentView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';

export default function HealthVaultScreen() {
  const t = getMessages('en');
  const [docs, setDocs] = useState<HealthDocumentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listHealthDocuments()
      .then(setDocs)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t.vault.title}</Text>
      <Text style={styles.privacy}>{t.vault.privateNotice}</Text>
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? <Text style={styles.notice}>{error}</Text> : null}
      {!loading && docs.length === 0 ? <Text style={styles.empty}>{t.vault.empty}</Text> : null}
      {docs.map((d) => (
        <View key={d.id} style={styles.card}>
          <Text style={styles.cardTitle}>{d.title}</Text>
          <Text style={styles.cardMeta}>
            {d.documentType} · {d.documentDate ?? 'Undated'} · {d.uploadStatus}
          </Text>
        </View>
      ))}
      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.xs },
  privacy: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginBottom: spacing.md, lineHeight: 18 },
  notice: { color: brandColors.pulseOrangeDeep, fontSize: typography.fontSize.body, marginBottom: spacing.md },
  empty: { color: lightTheme.textSecondary, fontSize: typography.fontSize.bodyLarge, marginVertical: spacing.lg },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  cardMeta: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, marginTop: spacing.xs },
  backBtn: { marginTop: spacing.lg, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
