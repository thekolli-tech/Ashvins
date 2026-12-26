import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { SupportedLocale } from '@g-health/shared-types';
import { useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { JivaMascot } from '../../src/components/JivaMascot';

export default function PatientHomeScreen() {
  const { user, devProfile, logout } = useAuth();
  const { theme } = useTheme();
  const [locale, setLocale] = useState<SupportedLocale>(devProfile?.preferredLanguage ?? 'en');
  const t = getMessages(locale);

  const tiles = [
    { key: 'today', label: t.home.today, sub: 'Schedule & reminders', route: '/(patient)/today' as const, badge: '01', accent: true },
    { key: 'medicines', label: t.home.medicines, sub: 'Plans, doses & refills', route: '/(patient)/medicines' as const, badge: '02', accent: false },
    { key: 'appointments', label: t.home.appointments, sub: 'Doctor & lab visits', route: '/(patient)/appointments' as const, badge: '03', accent: false },
    { key: 'vault', label: t.home.reports, sub: 'Private documents', route: '/(patient)/vault' as const, badge: '04', accent: false },
    { key: 'skydive', label: t.home.askSkydive, sub: 'AI care companion', route: '/(patient)/skydive' as const, badge: 'AI', accent: true },
    { key: 'help', label: t.home.needHelp, sub: 'Emergency & support', route: '/(patient)/help' as const, badge: '06', accent: false },
  ];

  return (
    <AppShell
      mode="patient"
      activeTab="home"
      title={user?.fullName ? `Welcome, ${user.fullName}` : 'Welcome to Ashvins'}
      subtitle={t.home.greeting}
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
      {/* Hero Summary Row */}
      <DepthCard style={styles.heroCard}>
        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <StatusPill label="Active Care Profile" tone="success" />
            <Text style={[styles.heroTitle, { color: theme.text }]}>
              Your everyday care, connected.
            </Text>
            <Text style={[styles.heroSub, { color: theme.textSecondary }]}>
              {devProfile
                ? `${devProfile.timezone} · ${devProfile.preferredLanguage === 'kn' ? 'ಕನ್ನಡ' : 'English'}`
                : 'Reminders stay private on your lock screen and records require explicit consent.'}
            </Text>
          </View>
          <JivaMascot mood="happy" size={68} float={false} />
        </View>
      </DepthCard>

      {/* Primary 6-Card Grid */}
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
                  backgroundColor: tile.accent
                    ? 'rgba(255,255,255,0.2)'
                    : theme.surfaceAlt,
                  borderColor: tile.accent
                    ? 'rgba(255,255,255,0.28)'
                    : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: tile.accent ? '#FFFFFF' : theme.textMuted },
                ]}
              >
                {tile.badge}
              </Text>
            </View>
            <View>
              <Text
                style={[
                  styles.tileLabel,
                  { color: tile.accent ? '#FFFFFF' : theme.text },
                ]}
              >
                {tile.label}
              </Text>
              <Text
                style={[
                  styles.tileSub,
                  { color: tile.accent ? 'rgba(255,255,255,0.88)' : theme.textSecondary },
                ]}
              >
                {tile.sub}
              </Text>
            </View>
          </DepthCard>
        ))}
      </View>

      {/* Secondary Links */}
      <View style={styles.row}>
        <DepthCard
          style={styles.smallAction}
          onPress={() => router.push('/(patient)/permissions')}
        >
          <Text style={[styles.smallTitle, { color: theme.text }]}>Family Sharing &amp; Consent</Text>
          <Text style={[styles.smallSub, { color: theme.textMuted }]}>Control what guardians can see →</Text>
        </DepthCard>
        <DepthCard
          style={styles.smallAction}
          onPress={() => router.push('/(guardian)/home')}
        >
          <Text style={[styles.smallTitle, { color: theme.text }]}>Guardian Portal</Text>
          <Text style={[styles.smallSub, { color: theme.textMuted }]}>Switch to family caregiver view →</Text>
        </DepthCard>
      </View>

      <View style={styles.footerRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(patient)/onboarding')}
          style={[styles.footerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.footerBtnText, { color: theme.text }]}>Switch Role / Edit Profile</Text>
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

      <Text style={[styles.safety, { color: theme.textMuted }]}>{t.safety.emergencyNotice}</Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  langBtn: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  langText: {
    fontFamily: fontFamilies.display,
    fontSize: 12.5,
    fontWeight: '600',
  },
  heroCard: {
    padding: 20,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  heroCopy: {
    flex: 1,
    gap: 6,
  },
  heroTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heroSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 13.5,
    lineHeight: 19,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tile: {
    width: '48.2%',
    minWidth: 150,
    flexGrow: 1,
    minHeight: 132,
    justifyContent: 'space-between',
    gap: 14,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: fontFamilies.display,
    fontSize: 11,
    fontWeight: '700',
  },
  tileLabel: {
    fontFamily: fontFamilies.display,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  tileSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  smallAction: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  smallTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 15,
    fontWeight: '700',
  },
  smallSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  footerBtn: {
    flex: 1,
    minWidth: 160,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
  },
  safety: {
    fontFamily: fontFamilies.sans,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
});
