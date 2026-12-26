import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import type { ConsentGrantView, GuardianInvitationView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function PatientPermissionsScreen() {
  const { theme } = useTheme();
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
    <AppShell
      mode="patient"
      activeTab="home"
      title="Family Sharing & Consent"
      subtitle="Linked guardians never receive automatic access. Every category requires your explicit consent."
    >
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}

      <Text style={[styles.sectionTitle, { color: theme.text }]}>Connected Guardians</Text>
      {relationships.length === 0 && !loading ? (
        <DepthCard>
          <Text style={[styles.body, { color: theme.textSecondary }]}>No guardian relationships yet.</Text>
        </DepthCard>
      ) : null}
      {relationships.map((r) => (
        <DepthCard key={r.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{r.relationship}</Text>
            <StatusPill label={r.status} tone={r.status === 'active' ? 'success' : 'neutral'} />
          </View>
        </DepthCard>
      ))}

      <Text style={[styles.sectionTitle, { color: theme.text }]}>Consent Grants</Text>
      {grants.length === 0 && !loading ? (
        <DepthCard>
          <Text style={[styles.body, { color: theme.textSecondary }]}>No active sharing grants.</Text>
        </DepthCard>
      ) : null}
      {grants.map((g) => (
        <DepthCard key={g.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {g.permission} · {g.resourceType}
            </Text>
            <StatusPill label={g.status} tone={g.status === 'active' ? 'success' : 'danger'} />
          </View>
          <Text style={[styles.meta, { color: theme.textMuted }]}>Purpose: {g.purpose}</Text>
          {g.status === 'active' ? (
            <Pressable style={styles.revokeBtn} onPress={() => void handleRevoke(g.id)}>
              <Text style={styles.revokeText}>Revoke access</Text>
            </Pressable>
          ) : null}
        </DepthCard>
      ))}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontFamily: fontFamilies.display, fontSize: 16, fontWeight: '700', marginTop: 6 },
  card: { gap: 6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 16, fontWeight: '700', flex: 1 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 13 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  revokeBtn: {
    marginTop: 6,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  revokeText: { fontFamily: fontFamilies.display, color: '#EF4444', fontWeight: '600', fontSize: 13.5 },
});
