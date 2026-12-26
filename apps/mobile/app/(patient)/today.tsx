import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { CareAlertView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';

export default function TodayScreen() {
  const t = getMessages('en');
  const [alerts, setAlerts] = useState<CareAlertView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listCareAlerts()
      .then(setAlerts)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t.home.today}</Text>
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? <Text style={styles.notice}>{error}</Text> : null}
      {!loading && alerts.length === 0 ? <Text style={styles.empty}>{t.reminders.empty}</Text> : null}
      {alerts.map((alert) => (
        <View key={alert.id} style={styles.card}>
          <Text style={styles.cardTitle}>{alert.title}</Text>
          <Text style={styles.cardMeta}>{alert.scheduledAt} · {alert.timezone}</Text>
          <Text style={styles.cardBody}>{alert.safeMessage}</Text>
        </View>
      ))}
      <Text style={styles.footnote}>{t.reminders.forceStopNotice}</Text>
      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.md },
  notice: { color: brandColors.pulseOrangeDeep, fontSize: typography.fontSize.body, marginBottom: spacing.md },
  empty: { color: lightTheme.textSecondary, fontSize: typography.fontSize.bodyLarge, marginVertical: spacing.lg },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  cardMeta: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.xs },
  cardBody: { fontSize: typography.fontSize.body, color: lightTheme.textPrimary, marginTop: spacing.xs },
  footnote: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.md, lineHeight: 18 },
  backBtn: { marginTop: spacing.lg, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
