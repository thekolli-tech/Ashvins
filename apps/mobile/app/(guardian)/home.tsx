import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { GuardianInvitationView, SupportedLocale } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function GuardianHomeScreen() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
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
    { key: 'invitations', label: t.guardian.invitations, sub: 'Pending family invites', route: '/(guardian)/invitations' as const, badge: '01', accent: true },
    { key: 'carePlan', label: t.guardian.carePlan, sub: 'Shared care timeline', route: '/(guardian)/care-plan' as const, badge: '02', accent: false },
    { key: 'checkins', label: t.guardian.checkins, sub: 'Daily well-being updates', route: '/(guardian)/checkins' as const, badge: '03', accent: false },
    { key: 'settings', label: t.guardian.settings, sub: 'Alerts & preferences', route: '/(guardian)/settings' as const, badge: '04', accent: false },
  ];

  return (
    <AppShell
      mode="guardian"
      activeTab="home"
      title={t.guardian.title}
      subtitle={`${user?.fullName ?? 'Guardian'} · ${relationships.length} ${t.guardian.connectedPatients.toLowerCase()}`}
      rightAction={
        <Pressable
          accessibilityRole="button"
          onPress={() => setLocale((l) => (l === 'en' ? 'kn' : 'en'))}
          style={[styles.langBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.langText, { color: theme.text }]}>
            {locale === 'en' ? 'ಕನ್ನಡ' : 'EN'}
          </Text>
        </Pressable>
      }
    >
      <DepthCard style={styles.banner}>
        <StatusPill label="Consent-first access" tone="accent" />
        <Text style={[styles.bannerText, { color: theme.textSecondary }]}>
          {t.guardian.missedReminderNotice}
        </Text>
      </DepthCard>

      <View style={styles.grid}>
        {tiles.map((tile) => (
          <DepthCard
            key={tile.key}
            accent={tile.accent}
            onPress={() => router.push(tile.route)}
            style={styles.tile}
          >
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: tile.accent ? 'rgba(255,255,255,0.2)' : theme.surfaceAlt,
                  borderColor: tile.accent ? 'rgba(255,255,255,0.28)' : theme.border,
                },
              ]}
            >
              <Text style={[styles.badgeText, { color: tile.accent ? '#FFFFFF' : theme.textMuted }]}>
                {tile.badge}
              </Text>
            </View>
            <View>
              <Text style={[styles.tileLabel, { color: tile.accent ? '#FFFFFF' : theme.text }]}>
                {tile.label}
              </Text>
              <Text style={[styles.tileSub, { color: tile.accent ? 'rgba(255,255,255,0.88)' : theme.textSecondary }]}>
                {tile.sub}
              </Text>
            </View>
          </DepthCard>
        ))}
      </View>

      <View style={styles.footerRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(patient)/home')}
          style={[styles.footerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.footerBtnText, { color: theme.text }]}>Switch to Patient View</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            await logout();
            router.replace('/(auth)/welcome');
          }}
          style={[styles.footerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.footerBtnText, { color: brandColors.pulseOrangeDeep }]}>Sign out</Text>
        </Pressable>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  langBtn: { height: 36, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  langText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  banner: { gap: 8 },
  bannerText: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '48.2%', minWidth: 150, flexGrow: 1, minHeight: 130, justifyContent: 'space-between', gap: 14 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, borderWidth: 1 },
  badgeText: { fontFamily: fontFamilies.display, fontSize: 11, fontWeight: '700' },
  tileLabel: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  tileSub: { fontFamily: fontFamilies.sans, fontSize: 12.5, marginTop: 2 },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  footerBtn: { flex: 1, minWidth: 160, minHeight: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  footerBtnText: { fontFamily: fontFamilies.display, fontSize: 13.5, fontWeight: '600' },
});
