import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import type { GuardianInvitationView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function GuardianInvitationsScreen() {
  const { theme } = useTheme();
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
    <AppShell
      mode="guardian"
      activeTab="invitations"
      title="Pending Invitations"
      subtitle="Accepting an invite connects your account; record access still requires explicit patient consent."
    >
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}
      {!loading && invites.length === 0 ? (
        <DepthCard>
          <Text style={[styles.body, { color: theme.textSecondary }]}>No pending guardian invitations.</Text>
        </DepthCard>
      ) : null}
      {invites.map((inv) => (
        <DepthCard key={inv.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{inv.relationship}</Text>
            <StatusPill label={inv.status} tone="accent" />
          </View>
          <View style={styles.actions}>
            <Pressable style={styles.acceptBtn} onPress={() => void respond(inv.id, true)}>
              <Text style={styles.acceptText}>Accept</Text>
            </Pressable>
            <Pressable
              style={[styles.rejectBtn, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}
              onPress={() => void respond(inv.id, false)}
            >
              <Text style={[styles.rejectText, { color: theme.text }]}>Reject</Text>
            </Pressable>
          </View>
        </DepthCard>
      ))}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10 },
  acceptBtn: { flex: 1, minHeight: 42, backgroundColor: brandColors.pulseOrange, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  acceptText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  rejectBtn: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  rejectText: { fontFamily: fontFamilies.display, fontWeight: '600', fontSize: 14 },
});
