import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getLanguageNativeLabel, getMessages, getNextLocale } from '@g-health/localization';
import type { GuardianInvitationView, SupportedLocale } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { FadeReveal, PulseBeacon } from '../../src/components/Motion';

const TIMELINE_EVENTS = [
  {
    id: 'consent',
    title: 'Consent-first policy active',
    detail: 'Health records remain hidden until the patient explicitly grants category consent.',
    tone: '#10B981',
    tag: 'Verified',
  },
  {
    id: 'escalation',
    title: 'Escalation guardrail ready',
    detail: 'Missed reminders trigger gentle alerts only — never treated as proof a dose was skipped.',
    tone: '#FF6B00',
    tag: 'Configured',
  },
  {
    id: 'audit',
    title: 'Immutable access ledger',
    detail: 'Every authorized read and note mutation is recorded in the append-only audit log.',
    tone: '#0EA5E9',
    tag: 'Protected',
  },
];

export default function GuardianHomeScreen() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const [locale, setLocale] = useState<SupportedLocale>('en');
  const [relationships, setRelationships] = useState<GuardianInvitationView[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const t = getMessages(locale);

  useEffect(() => {
    mobileApiClient
      .listGuardianRelationships()
      .then((list) => {
        setRelationships(list);
        const firstActive = list.find((r) => r.status === 'active');
        if (firstActive) {
          setSelectedPatientId(firstActive.patientId);
        }
      })
      .catch(() => setRelationships([]));
  }, []);

  const activeRelationships = relationships.filter((r) => r.status === 'active');
  const activeCount = activeRelationships.length;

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
      subtitle={`${user?.fullName ?? 'Guardian'} · ${activeCount} active ${t.guardian.connectedPatients.toLowerCase()}`}
      rightAction={
        <Pressable
          accessibilityRole="button"
          onPress={() => setLocale((l) => getNextLocale(l))}
          style={[styles.langBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.langText, { color: theme.text }]}>
            {getLanguageNativeLabel(locale)}
          </Text>
        </Pressable>
      }
    >
      {/* Guardian KPI Strip */}
      <FadeReveal delay={0}>
        <View style={styles.kpiRow}>
          <DepthCard style={styles.kpiCard}>
            <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Connected</Text>
            <Text style={[styles.kpiVal, { color: theme.text }]}>{activeCount}</Text>
            <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>Active patients</Text>
          </DepthCard>
          <DepthCard style={styles.kpiCard}>
            <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Invites</Text>
            <Text style={[styles.kpiVal, { color: brandColors.pulseOrange }]}>
              {relationships.filter((r) => r.status === 'invited').length}
            </Text>
            <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>Awaiting review</Text>
          </DepthCard>
          <DepthCard style={styles.kpiCard}>
            <View style={styles.beaconLine}>
              <PulseBeacon color="#10B981" size={6} />
              <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Privacy</Text>
            </View>
            <Text style={[styles.kpiVal, { color: '#10B981' }]}>RLS</Text>
            <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>Consent-enforced</Text>
          </DepthCard>
        </View>
      </FadeReveal>

      {/* Multi-Dependant Switcher */}
      {activeRelationships.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {activeRelationships.map((rel) => {
            const active = selectedPatientId === rel.patientId;
            return (
              <Pressable
                key={rel.id}
                accessibilityRole="button"
                onPress={() => setSelectedPatientId(rel.patientId)}
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 7,
                  borderRadius: 999,
                  borderWidth: 1,
                  backgroundColor: active ? brandColors.pulseOrange : theme.surface,
                  borderColor: active ? brandColors.pulseOrange : theme.border,
                }}
              >
                <Text
                  style={{
                    fontFamily: fontFamilies.display,
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: active ? '#FFFFFF' : theme.textSecondary,
                  }}
                >
                  {rel.relationship}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Primary Action Grid */}
      <FadeReveal delay={70}>
        <View style={styles.grid}>
          {tiles.map((tile) => (
            <DepthCard
              key={tile.key}
              accent={tile.accent}
              onPress={() =>
                router.push(
                  selectedPatientId && (tile.key === 'carePlan' || tile.key === 'checkins')
                    ? { pathname: tile.route, params: { patientId: selectedPatientId } }
                    : tile.route,
                )
              }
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
      </FadeReveal>

      {/* Visual Care Activity Timeline */}
      <FadeReveal delay={130}>
        <DepthCard style={styles.timelineCard}>
          <View style={styles.timelineHeader}>
            <Text style={[styles.timelineTitle, { color: theme.text }]}>Care Governance Timeline</Text>
            <StatusPill label="Live Rules" tone="success" />
          </View>

          <View style={styles.timelineList}>
            {TIMELINE_EVENTS.map((ev, idx) => (
              <View key={ev.id} style={styles.timelineRow}>
                <View style={styles.railCol}>
                  <View style={[styles.railDot, { backgroundColor: ev.tone }]} />
                  {idx < TIMELINE_EVENTS.length - 1 ? (
                    <View style={[styles.railLine, { backgroundColor: theme.border }]} />
                  ) : null}
                </View>
                <View style={styles.evContent}>
                  <View style={styles.evTop}>
                    <Text style={[styles.evTitle, { color: theme.text }]}>{ev.title}</Text>
                    <StatusPill label={ev.tag} tone="neutral" />
                  </View>
                  <Text style={[styles.evDetail, { color: theme.textSecondary }]}>{ev.detail}</Text>
                </View>
              </View>
            ))}
          </View>
        </DepthCard>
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
    </AppShell>
  );
}

const styles = StyleSheet.create({
  langBtn: { height: 36, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  langText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: { flex: 1, minWidth: 140, gap: 3 },
  beaconLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kpiLabel: { fontFamily: fontFamilies.display, fontSize: 11.5, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  kpiVal: { fontFamily: fontFamilies.display, fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  kpiSub: { fontFamily: fontFamilies.sans, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '48.2%', minWidth: 150, flexGrow: 1, minHeight: 124, justifyContent: 'space-between', gap: 12 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, borderWidth: 1 },
  badgeText: { fontFamily: fontFamilies.display, fontSize: 11, fontWeight: '700' },
  tileLabel: { fontFamily: fontFamilies.display, fontSize: 16.5, fontWeight: '700' },
  tileSub: { fontFamily: fontFamilies.sans, fontSize: 12.5, marginTop: 2 },
  timelineCard: { gap: 14 },
  timelineHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timelineTitle: { fontFamily: fontFamilies.display, fontSize: 16.5, fontWeight: '700' },
  timelineList: { gap: 0 },
  timelineRow: { flexDirection: 'row', gap: 12, minHeight: 62 },
  railCol: { alignItems: 'center', width: 14, paddingTop: 5 },
  railDot: { width: 10, height: 10, borderRadius: 999 },
  railLine: { width: 2, flex: 1, marginVertical: 4 },
  evContent: { flex: 1, paddingBottom: 14, gap: 3 },
  evTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  evTitle: { fontFamily: fontFamilies.display, fontSize: 14.5, fontWeight: '600', flex: 1 },
  evDetail: { fontFamily: fontFamilies.sans, fontSize: 13, lineHeight: 18 },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  footerBtn: { flex: 1, minWidth: 160, minHeight: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  footerBtnText: { fontFamily: fontFamilies.display, fontSize: 13.5, fontWeight: '600' },
});
