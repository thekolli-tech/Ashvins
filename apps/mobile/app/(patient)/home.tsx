import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getLanguageNativeLabel, getMessages, getNextLocale } from '@g-health/localization';
import type { SupportedLocale } from '@g-health/shared-types';
import { useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { JivaMascot } from '../../src/components/JivaMascot';
import {
  AnimatedProgressBar,
  FadeReveal,
  PulseBeacon,
  RingGauge,
} from '../../src/components/Motion';

export default function PatientHomeScreen() {
  const { user, devProfile, logout } = useAuth();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const [locale, setLocale] = useState<SupportedLocale>(devProfile?.preferredLanguage ?? 'en');
  const t = getMessages(locale);

  const secondaryTiles = [
    {
      key: 'medicines',
      label: t.home.medicines,
      sub: 'Plans, doses & refills',
      meta: 'Rx & personal',
      route: '/(patient)/medicines' as const,
      accent: '#0EA5E9',
    },
    {
      key: 'appointments',
      label: t.home.appointments,
      sub: 'Doctor & lab visits',
      meta: 'Calendar',
      route: '/(patient)/appointments' as const,
      accent: '#6366F1',
    },
    {
      key: 'vault',
      label: t.home.reports,
      sub: 'Private health documents',
      meta: 'Consent-locked',
      route: '/(patient)/vault' as const,
      accent: '#10B981',
    },
    {
      key: 'help',
      label: t.home.needHelp,
      sub: 'Emergency & support',
      meta: '108 / 112',
      route: '/(patient)/help' as const,
      accent: '#EF4444',
    },
  ];

  return (
    <AppShell
      mode="patient"
      activeTab="home"
      title={user?.fullName ? `Welcome, ${user.fullName}` : 'Welcome to Jiya One'}
      subtitle={t.home.greeting}
      rightAction={
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(patient)/notifications' as Parameters<typeof router.push>[0])}
            style={[styles.langBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.langText, { color: theme.text }]}>Inbox</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setLocale((l) => getNextLocale(l))}
            style={[styles.langBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.langText, { color: theme.text }]}>
              {getLanguageNativeLabel(locale)}
            </Text>
          </Pressable>
        </View>
      }
    >
      {/* Top Bento Row: Live Care Readiness + Jiva Presence */}
      <FadeReveal delay={0}>
        <View style={isWide ? styles.bentoRowWide : styles.bentoStack}>
          <DepthCard style={isWide ? styles.overviewCardWide : styles.overviewCardMobile}>
            <View style={styles.overviewTop}>
              <View style={styles.statusLine}>
                <PulseBeacon color="#10B981" size={7} />
                <Text style={[styles.statusCaption, { color: theme.textMuted }]}>
                  Care shield active
                </Text>
              </View>
              <StatusPill label={devProfile?.timezone ?? 'Asia/Kolkata'} tone="neutral" />
            </View>

            <View style={styles.gaugeRow}>
              <RingGauge
                value={100}
                max={100}
                size={84}
                label="Ready"
                sublabel="reminders"
                color={brandColors.pulseOrange}
              />
              <View style={styles.gaugeCopy}>
                <Text style={[styles.heroTitle, { color: theme.text }]}>
                  Your everyday care, connected.
                </Text>
                <Text style={[styles.heroSub, { color: theme.textSecondary }]}>
                  Lock-screen notifications stay private. Health records are shared only with
                  explicit consent.
                </Text>
                <View style={styles.progressWrap}>
                  <AnimatedProgressBar progress={1} height={6} color="#10B981" />
                </View>
              </View>
            </View>
          </DepthCard>

          <DepthCard
            accent
            onPress={() => router.push('/(patient)/skydive')}
            style={isWide ? styles.jivaCardWide : styles.jivaCardMobile}
          >
            <View style={styles.jivaTop}>
              <Text style={styles.jivaBadge}>AI COMPANION</Text>
              <Text style={styles.jivaArrow}>↗</Text>
            </View>
            <View style={styles.jivaMobileBody}>
              <JivaMascot mood="excited" size={56} float={false} />
              <View style={styles.jivaTextCol}>
                <Text style={styles.jivaTitle}>Ask Jiva</Text>
                <Text style={styles.jivaSub}>Find records &amp; prep visits</Text>
              </View>
            </View>
          </DepthCard>
        </View>
      </FadeReveal>

      {/* Spotlight Action: Today's Schedule */}
      <FadeReveal delay={70}>
        <DepthCard
          onPress={() => router.push('/(patient)/today')}
          style={styles.todaySpotlight}
        >
          <View style={styles.spotlightLeft}>
            <View style={styles.spotlightTag}>
              <Text style={styles.spotlightTagText}>TODAY</Text>
            </View>
            <Text style={[styles.spotlightTitle, { color: theme.text }]}>
              Open today&apos;s care schedule
            </Text>
            <Text style={[styles.spotlightSub, { color: theme.textSecondary }]}>
              Track Taken, Later, and Skipped reminders with offline support.
            </Text>
          </View>
          <View style={[styles.spotlightCta, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
            <Text style={[styles.spotlightCtaText, { color: theme.text }]}>View →</Text>
          </View>
        </DepthCard>
      </FadeReveal>

      {/* Core Care Modules Grid */}
      <FadeReveal delay={130}>
        <View style={styles.grid}>
          {secondaryTiles.map((tile) => (
            <DepthCard
              key={tile.key}
              onPress={() => router.push(tile.route)}
              style={isWide ? styles.moduleCardWide : styles.moduleCardMobile}
            >
              <View style={styles.moduleTop}>
                <View style={[styles.accentDot, { backgroundColor: tile.accent }]} />
                <Text style={[styles.moduleMeta, { color: theme.textMuted }]}>{tile.meta}</Text>
              </View>
              <Text style={[styles.moduleTitle, { color: theme.text }]}>{tile.label}</Text>
              <Text style={[styles.moduleSub, { color: theme.textSecondary }]}>{tile.sub}</Text>
            </DepthCard>
          ))}
        </View>
      </FadeReveal>

      {/* Coordination Strip */}
      <FadeReveal delay={180}>
        <View style={styles.row}>
          <DepthCard
            style={styles.coordCard}
            onPress={() => router.push('/(patient)/permissions')}
          >
            <Text style={[styles.coordTitle, { color: theme.text }]}>Family Sharing &amp; Consent</Text>
            <Text style={[styles.coordSub, { color: theme.textMuted }]}>
              Granular permissions &amp; instant revocation →
            </Text>
          </DepthCard>
          <DepthCard
            style={styles.coordCard}
            onPress={() => router.push('/(guardian)/home')}
          >
            <Text style={[styles.coordTitle, { color: theme.text }]}>Guardian Portal</Text>
            <Text style={[styles.coordSub, { color: theme.textMuted }]}>
              Switch to family caregiver timeline →
            </Text>
          </DepthCard>
        </View>
      </FadeReveal>

      <View style={styles.footerRow}>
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
  langText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  bentoRowWide: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  bentoStack: {
    flexDirection: 'column',
    gap: 12,
  },
  overviewCardWide: {
    flex: 2,
    gap: 14,
  },
  overviewCardMobile: {
    width: '100%',
    gap: 12,
  },
  overviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusCaption: {
    fontFamily: fontFamilies.display,
    fontSize: 12,
    fontWeight: '600',
  },
  gaugeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  gaugeCopy: {
    flex: 1,
    gap: 5,
  },
  heroTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.35,
  },
  heroSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  progressWrap: {
    marginTop: 4,
  },
  jivaCardWide: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 10,
  },
  jivaCardMobile: {
    width: '100%',
    gap: 8,
  },
  jivaMobileBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  jivaTextCol: {
    flex: 1,
    gap: 2,
  },
  jivaTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jivaBadge: {
    fontFamily: fontFamilies.display,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: 'rgba(255,255,255,0.9)',
  },
  jivaArrow: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  jivaCenter: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  jivaTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  jivaSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 1,
  },
  todaySpotlight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  spotlightLeft: {
    flex: 1,
    gap: 4,
  },
  spotlightTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255,107,0,0.12)',
  },
  spotlightTagText: {
    fontFamily: fontFamilies.display,
    fontSize: 10.5,
    fontWeight: '700',
    color: brandColors.pulseOrangeDeep,
    letterSpacing: 0.5,
  },
  spotlightTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  spotlightSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 13.5,
    lineHeight: 19,
  },
  spotlightCta: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  spotlightCtaText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  moduleCardWide: {
    flex: 1,
    minWidth: 160,
    gap: 5,
  },
  moduleCardMobile: {
    width: '47.5%',
    gap: 5,
  },
  moduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  accentDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  moduleMeta: {
    fontFamily: fontFamilies.display,
    fontSize: 11,
    fontWeight: '600',
  },
  moduleTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  moduleSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  coordCard: {
    flex: 1,
    minWidth: 220,
    gap: 3,
  },
  coordTitle: { fontFamily: fontFamilies.display, fontSize: 15, fontWeight: '700' },
  coordSub: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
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
  footerBtnText: { fontFamily: fontFamilies.display, fontSize: 13.5, fontWeight: '600' },
  safety: { fontFamily: fontFamilies.sans, fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
