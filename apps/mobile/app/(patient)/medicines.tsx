import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { MedicinePlanView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';

export default function MedicinesScreen() {
  const t = getMessages('en');
  const [plans, setPlans] = useState<MedicinePlanView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listMedicinePlans()
      .then(setPlans)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t.medicines.title}</Text>
      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? <Text style={styles.notice}>{error}</Text> : null}
      {!loading && plans.length === 0 ? <Text style={styles.empty}>{t.medicines.empty}</Text> : null}
      {plans.map((p) => (
        <View key={p.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {p.medicineName} {p.strength ?? ''}
          </Text>
          <Text style={styles.badge}>
            {p.sourceType === 'PROVIDER_ISSUED' ? t.medicines.providerIssued : t.medicines.patientEntered}
          </Text>
          <Text style={styles.cardMeta}>Times: {p.schedule.times.join(', ')} ({p.timezone})</Text>
          {p.instructions ? <Text style={styles.cardBody}>{p.instructions}</Text> : null}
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
  notice: { color: brandColors.pulseOrangeDeep, fontSize: typography.fontSize.body, marginBottom: spacing.md },
  empty: { color: lightTheme.textSecondary, fontSize: typography.fontSize.bodyLarge, marginVertical: spacing.lg },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  badge: { fontSize: typography.fontSize.caption, fontWeight: '700', color: brandColors.pulseOrangeDeep, marginTop: spacing.xs },
  cardMeta: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, marginTop: spacing.xs },
  cardBody: { fontSize: typography.fontSize.body, color: lightTheme.textPrimary, marginTop: spacing.xs },
  backBtn: { marginTop: spacing.lg, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
