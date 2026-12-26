import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { CareAlertView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function TodayScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [alerts, setAlerts] = useState<CareAlertView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<string, 'taken' | 'later' | 'skipped'>>({});

  useEffect(() => {
    mobileApiClient
      .listCareAlerts()
      .then(setAlerts)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  return (
    <AppShell
      mode="patient"
      activeTab="today"
      title={t.home.today}
      subtitle="Your scheduled reminders and daily check-ins in one calm view."
    >
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}

      {error ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}

      {!loading && alerts.length === 0 ? (
        <DepthCard>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t.reminders.empty}</Text>
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 4 }]}>
            Scheduled medicine and appointment reminders appear here automatically.
          </Text>
        </DepthCard>
      ) : null}

      {alerts.map((alert) => {
        const localStatus = statuses[alert.id];
        return (
          <DepthCard key={alert.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>{alert.title}</Text>
              <StatusPill
                label={localStatus ? localStatus.toUpperCase() : alert.status}
                tone={localStatus === 'taken' ? 'success' : localStatus === 'skipped' ? 'danger' : 'accent'}
              />
            </View>
            <Text style={[styles.meta, { color: theme.textMuted }]}>
              {alert.scheduledAt} · {alert.timezone}
            </Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>{alert.safeMessage}</Text>

            <View style={styles.actions}>
              {(['taken', 'later', 'skipped'] as const).map((action) => (
                <Pressable
                  key={action}
                  onPress={() => setStatuses((prev) => ({ ...prev, [alert.id]: action }))}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor:
                        localStatus === action ? brandColors.pulseOrange : theme.surfaceAlt,
                      borderColor:
                        localStatus === action ? brandColors.pulseOrange : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.actionText,
                      { color: localStatus === action ? '#FFFFFF' : theme.text },
                    ]}
                  >
                    {action === 'taken' ? t.reminders.taken : action === 'later' ? t.reminders.later : t.reminders.skipped}
                  </Text>
                </Pressable>
              ))}
            </View>
          </DepthCard>
        );
      })}

      <Text style={[styles.footnote, { color: theme.textMuted }]}>{t.reminders.forceStopNotice}</Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700', flex: 1 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 6 },
  actionBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontFamily: fontFamilies.display, fontSize: 13, fontWeight: '600' },
  footnote: { fontFamily: fontFamilies.sans, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
