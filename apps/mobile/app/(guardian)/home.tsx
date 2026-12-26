import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { GuardianInvitationView, SupportedLocale } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useAuth } from '../../src/services/auth-context';

export default function GuardianHomeScreen() {
  const { user, logout } = useAuth();
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [relationships, setRelationships] = useState<GuardianInvitationView[]>([]);
  const t = getMessages(locale);

  useEffect(() => {
    mobileApiClient
      .listGuardianRelationships()
      .then(setRelationships)
      .catch(() => setRelationships([]));
  }, []);

  const tiles = [
    { key: 'invitations', label: t.guardian.invitations, route: '/(guardian)/invitations' as const },
    { key: 'carePlan', label: t.guardian.carePlan, route: '/(guardian)/care-plan' as const },
    { key: 'checkins', label: t.guardian.checkins, route: '/(guardian)/checkins' as const },
    { key: 'settings', label: t.guardian.settings, route: '/(guardian)/settings' as const },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t.guardian.title}</Text>
          <Text style={styles.meta}>
            {user?.fullName ?? 'Guardian'} · {relationships.length} {t.guardian.connectedPatients}
          </Text>
        </View>
        <Pressable
          style={styles.langBtn}
          onPress={() => setLocale((l) => (l === 'en' ? 'kn' : 'en'))}
        >
          <Text style={styles.langText}>{locale === 'en' ? 'ಕನ್ನಡ' : 'EN'}</Text>
        </Pressable>
      </View>

      <Text style={styles.notice}>{t.guardian.missedReminderNotice}</Text>

      <View style={styles.grid}>
        {tiles.map((tile) => (
          <Pressable
            key={tile.key}
            accessibilityRole="button"
            style={styles.tile}
            onPress={() => router.push(tile.route)}
          >
            <Text style={styles.tileLabel}>{tile.label}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={styles.signOutBtn}
        onPress={async () => {
          await logout();
          router.replace('/(auth)/welcome');
        }}
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian },
  meta: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, marginTop: spacing.xs },
  langBtn: { minHeight: accessibility.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 12, borderWidth: 1.5, borderColor: brandColors.pulseOrange, backgroundColor: lightTheme.surface },
  langText: { fontSize: typography.fontSize.body, fontWeight: '700', color: brandColors.pulseOrangeDeep },
  notice: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginBottom: spacing.lg, lineHeight: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { width: '47%', minHeight: 108, borderRadius: 18, backgroundColor: lightTheme.surface, borderWidth: 1.5, borderColor: lightTheme.border, justifyContent: 'center', alignItems: 'center', padding: spacing.md },
  tileLabel: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian, textAlign: 'center' },
  signOutBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, borderRadius: 12, borderWidth: 1.5, borderColor: lightTheme.border, justifyContent: 'center', alignItems: 'center', backgroundColor: lightTheme.surface },
  signOutText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
