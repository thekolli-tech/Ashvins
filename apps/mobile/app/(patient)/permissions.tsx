import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import type { ConsentGrantView, GuardianInvitationView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';

export default function PatientPermissionsScreen() {
  const [relationships, setRelationships] = useState<GuardianInvitationView[]>([]);
  const [grants, setGrants] = useState<ConsentGrantView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      mobileApiClient.listGuardianRelationships(),
      mobileApiClient.listConsentGrants(),
    ])
      .then(([rels, cs]) => {
        setRelationships(rels);
        setGrants(cs);
        setError(null);
      })
      .catch(() => setError('Unable to load sharing permissions right now.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleRevoke = async (id: string) => {
    try {
      await mobileApiClient.revokeConsentGrant(id, 'Revoked by patient');
      load();
    } catch {
      setError('Unable to revoke consent right now.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Family & Sharing Permissions</Text>
      <Text style={styles.note}>
        Linked guardians do not receive automatic access. Every record category requires your explicit consent.
      </Text>

      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.sectionTitle}>Connected Guardians</Text>
      {relationships.length === 0 && !loading ? (
        <Text style={styles.empty}>No guardian relationships yet.</Text>
      ) : null}
      {relationships.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.cardTitle}>{r.relationship}</Text>
          <Text style={styles.cardMeta}>Status: {r.status}</Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Consent Grants</Text>
      {grants.length === 0 && !loading ? (
        <Text style={styles.empty}>No active sharing grants.</Text>
      ) : null}
      {grants.map((g) => (
        <View key={g.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {g.permission} · {g.resourceType}
          </Text>
          <Text style={styles.cardMeta}>
            Purpose: {g.purpose} · Status: {g.status}
          </Text>
          {g.status === 'active' ? (
            <Pressable style={styles.revokeBtn} onPress={() => void handleRevoke(g.id)}>
              <Text style={styles.revokeText}>Revoke access</Text>
            </Pressable>
          ) : null}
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
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian },
  note: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.xs, lineHeight: 18 },
  sectionTitle: { fontSize: typography.fontSize.title, fontWeight: '700', color: brandColors.obsidian, marginTop: spacing.lg, marginBottom: spacing.sm },
  empty: { color: lightTheme.textSecondary, fontSize: typography.fontSize.body },
  error: { color: lightTheme.danger, fontSize: typography.fontSize.body, marginTop: spacing.sm },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.sm },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  cardMeta: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.xs },
  revokeBtn: { marginTop: spacing.sm, minHeight: 44, borderRadius: 10, borderWidth: 1.5, borderColor: lightTheme.danger, alignItems: 'center', justifyContent: 'center' },
  revokeText: { color: lightTheme.danger, fontWeight: '700' },
  backBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
