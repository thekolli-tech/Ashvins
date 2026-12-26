import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, fontFamilies, spacing } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { SupportedLocale } from '@g-health/shared-types';
import { useAuth } from '../../src/services/auth-context';
import { JivaMascot } from '../../src/components/JivaMascot';

export default function PatientHomeScreen() {
  const { user, devProfile, logout } = useAuth();
  const [locale, setLocale] = useState<SupportedLocale>(devProfile?.preferredLanguage ?? 'en');
  const t = getMessages(locale);

  const tiles = [
    { key: 'today', label: t.home.today, sub: 'Daily schedule & reminders', route: '/(patient)/today' as const, accent: '#FF6B00', tint: '#FFF5EC', badge: '01', primary: true },
    { key: 'medicines', label: t.home.medicines, sub: 'Plans, doses & history', route: '/(patient)/medicines' as const, accent: '#0EA5E9', tint: '#EFF8FF', badge: '02', primary: false },
    { key: 'appointments', label: t.home.appointments, sub: 'Upcoming doctor visits', route: '/(patient)/appointments' as const, accent: '#6366F1', tint: '#EEF2FF', badge: '03', primary: false },
    { key: 'vault', label: t.home.reports, sub: 'Private health documents', route: '/(patient)/vault' as const, accent: '#10B981', tint: '#ECFDF5', badge: '04', primary: false },
    { key: 'skydive', label: t.home.askSkydive, sub: 'Safe care assistant', route: '/(patient)/skydive' as const, accent: '#FF6B00', tint: '#FFF5EC', badge: 'AI', primary: true },
    { key: 'help', label: t.home.needHelp, sub: 'Support & emergency info', route: '/(patient)/help' as const, accent: '#6B7280', tint: '#F3F4F6', badge: '06', primary: false },
  ];

  return (
    <ScrollView contentContainerStyle={styles.outer} showsVerticalScrollIndicator={false}>
      <View style={styles.shell}>
        {/* Top Bar */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.wordmark}>ASHVINS</Text>
            <Text style={styles.greeting}>
              {user?.fullName ? `Welcome, ${user.fullName}` : t.home.greeting}
            </Text>
          </View>
          <JivaMascot mood="happy" size={52} float={true} />
          <Pressable
            accessibilityRole="button"
            style={styles.langBtn}
            onPress={() => setLocale((l) => (l === 'en' ? 'kn' : 'en'))}
          >
            <Text style={styles.langText}>{locale === 'en' ? 'ಕನ್ನಡ' : 'EN'}</Text>
          </Pressable>
        </View>

        {/* Registered Profile Summary Pill */}
        {devProfile ? (
          <View style={styles.profileCard}>
            <View style={styles.profileRow}>
              <Text style={styles.profileTitle}>Your Profile</Text>
              <Pressable onPress={() => router.push('/(patient)/onboarding')}>
                <Text style={styles.editLink}>Edit</Text>
              </Pressable>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaChip}>{devProfile.dateOfBirth}</Text>
              <Text style={styles.metaChip}>{devProfile.timezone}</Text>
              <Text style={styles.metaChip}>
                {devProfile.preferredLanguage === 'kn' ? 'ಕನ್ನಡ' : 'English'}
              </Text>
            </View>
            {devProfile.emergencyContactName ? (
              <Text style={styles.emergencyLine}>
                Emergency contact: {devProfile.emergencyContactName}
                {devProfile.emergencyContactRelationship
                  ? ` (${devProfile.emergencyContactRelationship})`
                  : ''}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Primary 6-Tile Grid */}
        <View style={styles.grid}>
          {tiles.map((tile) => (
            <Pressable
              key={tile.key}
              accessibilityRole="button"
              style={({ pressed, hovered }) => [
                styles.tile,
                tile.primary && styles.tilePrimary,
                pressed && styles.tilePressed,
                Platform.OS === 'web'
                  ? ({
                      transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease',
                      transform: pressed ? 'scale(0.985)' : hovered ? 'translateY(-1.5px)' : 'translateY(0px)',
                      boxShadow: hovered
                        ? '0 10px 24px rgba(15, 17, 21, 0.06)'
                        : '0 1px 3px rgba(15, 17, 21, 0.02)',
                    } as unknown as object)
                  : undefined,
              ]}
              onPress={() => router.push(tile.route)}
            >
              <View
                style={[
                  styles.badge,
                  tile.primary
                    ? styles.badgePrimary
                    : { backgroundColor: tile.tint, borderColor: `${tile.accent}25` },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: tile.primary ? '#FFFFFF' : tile.accent },
                  ]}
                >
                  {tile.badge}
                </Text>
              </View>
              <Text style={[styles.tileLabel, tile.primary && styles.tileLabelPrimary]}>
                {tile.label}
              </Text>
              <Text style={[styles.tileSub, tile.primary && styles.tileSubPrimary]}>
                {tile.sub}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Secondary Coordination Links */}
        <View style={styles.quickRow}>
          <Pressable
            accessibilityRole="button"
            style={styles.quickBtn}
            onPress={() => router.push('/(patient)/permissions')}
          >
            <Text style={styles.quickBtnText}>Family sharing &amp; consent →</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.quickBtn}
            onPress={() => router.push('/(guardian)/home')}
          >
            <Text style={styles.quickBtnText}>Guardian view →</Text>
          </Pressable>
        </View>

        <Text style={styles.safety}>{t.safety.emergencyNotice}</Text>

        <Pressable
          accessibilityRole="button"
          style={styles.signOutBtn}
          onPress={async () => {
            await logout();
            router.replace('/(auth)/welcome');
          }}
        >
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  outer: {
    flexGrow: 1,
    backgroundColor: '#F6F7F9',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xl,
  },
  shell: {
    width: '100%',
    maxWidth: 520,
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerText: { flex: 1 },
  wordmark: {
    fontFamily: fontFamilies.display,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#6B7280',
  },
  greeting: {
    fontFamily: fontFamilies.display,
    fontSize: 26,
    fontWeight: '700',
    color: brandColors.obsidian,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  langBtn: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E3E7EE',
    backgroundColor: '#FFFFFF',
  },
  langText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECEF',
    borderRadius: 18,
    padding: 15,
    gap: 9,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  profileTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  editLink: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
    color: brandColors.pulseOrangeDeep,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  metaChip: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
    color: '#374151',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  emergencyLine: {
    fontFamily: fontFamilies.sans,
    fontSize: 13,
    color: '#4B5563',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tile: {
    width: '48.2%',
    minHeight: 128,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECEF',
    padding: 16,
    justifyContent: 'space-between',
    gap: 8,
  },
  tilePrimary: {
    backgroundColor: brandColors.pulseOrange,
    borderColor: brandColors.pulseOrange,
  },
  tilePressed: {
    opacity: 0.92,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgePrimary: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderColor: 'rgba(255,255,255,0.25)',
  },
  badgeText: {
    fontFamily: fontFamilies.display,
    fontSize: 11.5,
    fontWeight: '700',
  },
  tileLabel: {
    fontFamily: fontFamilies.display,
    fontSize: 17,
    fontWeight: '700',
    color: brandColors.obsidian,
    letterSpacing: -0.2,
  },
  tileLabelPrimary: {
    color: '#FFFFFF',
  },
  tileSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
    color: '#6B7280',
    lineHeight: 17,
  },
  tileSubPrimary: {
    color: 'rgba(255,255,255,0.88)',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECEF',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  quickBtnText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  safety: {
    fontFamily: fontFamilies.sans,
    fontSize: 12,
    color: '#7B818E',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  signOutBtn: {
    minHeight: accessibility.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E7EE',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  signOutText: {
    fontFamily: fontFamilies.display,
    fontSize: 14.5,
    fontWeight: '600',
    color: '#4B5563',
  },
});
