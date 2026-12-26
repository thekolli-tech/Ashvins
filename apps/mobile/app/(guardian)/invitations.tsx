import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import type { GuardianInvitationView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';

export default function GuardianInvitationsScreen() {
  const [invites, setInvites] = useState<GuardianInvitationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    mobileApiClient
      .listGuardianInvitations()
      .then(setInvites)
      .catch(() => setError('Unable to load invitations.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const respond = async (id: string, accept: boolean) => {
    try {
      if (accept) await mobileApiClient.acceptGuardianInvitation(id);
      else await mobileApiClient.rejectGuardianInvitation(id);
      load();
    } catch {
      setError('Could not update invitation status.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Pending Invitations</Text>
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && invites.length === 0 ? (
        <Text style={styles.empty}>No pending guardian invitations.</Text>
      ) : null}
      {invites.map((inv) => (
        <View key={inv.id} style={styles.card}>
          <Text style={styles.cardTitle}>Relationship: {inv.relationship}</Text>
          <Text style={styles.cardMeta}>Status: {inv.status}</Text>
          <View style={styles.actions}>
            <Pressable style={styles.acceptBtn} onPress={() => void respond(inv.id, true)}>
              <Text style={styles.acceptText}>Accept</Text>
            </Pressable>
            <Pressable style={styles.rejectBtn} onPress={() => void respond(inv.id, false)}>
              <Text style={styles.rejectText}>Reject</Text>
            </Pressable>
          </View>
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
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.md },
  empty: { color: lightTheme.textSecondary, fontSize: typography.fontSize.bodyLarge },
  error: { color: lightTheme.danger, fontSize: typography.fontSize.body, marginBottom: spacing.sm },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  cardMeta: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  acceptBtn: { flex: 1, minHeight: accessibility.minTouchTarget, backgroundColor: brandColors.pulseOrange, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  acceptText: { color: '#FFFFFF', fontWeight: '700' },
  rejectBtn: { flex: 1, minHeight: accessibility.minTouchTarget, borderColor: lightTheme.border, borderWidth: 1.5, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  rejectText: { color: brandColors.obsidian, fontWeight: '700' },
  backBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
