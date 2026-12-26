import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { AppointmentView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function AppointmentsScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [items, setItems] = useState<AppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listAppointments()
      .then(setItems)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  return (
    <AppShell
      mode="patient"
      activeTab="appointments"
      title={t.appointments.title}
      subtitle="Track doctor consultations, lab visits, and follow-up schedules."
    >
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}
      {!loading && items.length === 0 ? (
        <DepthCard>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t.appointments.empty}</Text>
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 4 }]}>
            Confirmed clinic and lab visits will appear here with reminder support.
          </Text>
        </DepthCard>
      ) : null}
      {items.map((a) => (
        <DepthCard key={a.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{a.title}</Text>
            <StatusPill
              label={a.status}
              tone={a.status === 'confirmed' ? 'success' : a.status === 'cancelled' ? 'danger' : 'accent'}
            />
          </View>
          <Text style={[styles.meta, { color: theme.textMuted }]}>
            {a.scheduledStart} · {a.timezone}
          </Text>
          {a.location ? <Text style={[styles.body, { color: theme.textSecondary }]}>{a.location}</Text> : null}
        </DepthCard>
      ))}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700', flex: 1 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 13 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
});
