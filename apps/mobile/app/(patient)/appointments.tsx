import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { AppointmentView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { FadeReveal, SkeletonBlock } from '../../src/components/Motion';

function parseDateBadge(iso: string): { day: string; month: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: '--', month: 'TBD' };
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return { day: String(d.getDate()).padStart(2, '0'), month: months[d.getMonth()] ?? 'TBD' };
}

export default function AppointmentsScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [items, setItems] = useState<AppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listAppointments()
      .then(setItems)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const handleCancel = async (id: string) => {
    if (cancellingId) return;
    setCancellingId(id);
    setError(null);
    try {
      const updated = await mobileApiClient.cancelAppointment(id);
      setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to cancel appointment right now.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <AppShell
      mode="patient"
      activeTab="appointments"
      title={t.appointments.title}
      subtitle="A structured calendar view of doctor consultations, lab tests, and follow-ups."
    >
      {loading ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBlock height={88} />
          <SkeletonBlock height={88} />
        </View>
      ) : null}

      {error ? (
        <View style={[styles.noticeBanner, { borderColor: 'rgba(245,158,11,0.35)', backgroundColor: theme.surfaceAlt }]}>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary }]}>{error}</Text>
        </View>
      ) : null}

      {!loading && items.length === 0 ? (
        <View style={[styles.emptyState, { borderColor: theme.border }]}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>{t.appointments.empty}</Text>
          <Text style={[styles.emptySub, { color: theme.textMuted }]}>
            Confirmed clinic and laboratory visits appear here with date badges and reminders.
          </Text>
        </View>
      ) : null}

      {items.map((a, idx) => {
        const badge = parseDateBadge(a.scheduledStart);
        const open = selectedId === a.id;
        return (
          <FadeReveal key={a.id} delay={idx * 45}>
            <Pressable onPress={() => setSelectedId(open ? null : a.id)}>
              <DepthCard style={styles.rowCard}>
                <View style={styles.rowMain}>
                  <View style={[styles.dateBadge, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                    <Text style={[styles.dateMonth, { color: brandColors.pulseOrange }]}>{badge.month}</Text>
                    <Text style={[styles.dateDay, { color: theme.text }]}>{badge.day}</Text>
                  </View>

                  <View style={styles.rowCopy}>
                    <View style={styles.rowTop}>
                      <Text style={[styles.rowTitle, { color: theme.text }]}>{a.title}</Text>
                      <StatusPill
                        label={a.status}
                        tone={a.status === 'confirmed' ? 'success' : a.status === 'cancelled' ? 'danger' : 'accent'}
                      />
                    </View>
                    <Text style={[styles.meta, { color: theme.textMuted }]}>
                      {a.appointmentType} · {a.timezone}
                    </Text>
                    {a.location ? (
                      <Text style={[styles.body, { color: theme.textSecondary }]}>{a.location}</Text>
                    ) : null}
                  </View>
                </View>

                {open ? (
                  <View style={[styles.detailPanel, { borderTopColor: theme.border }]}>
                    <Text style={[styles.detailLabel, { color: theme.textMuted }]}>VISIT DETAILS</Text>
                    <Text style={[styles.body, { color: theme.text }]}>
                      {a.notes ?? 'No visit notes added yet.'}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textMuted }]}>
                      Scheduled: {a.scheduledStart}
                    </Text>
                    {a.status !== 'cancelled' && a.status !== 'completed' ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={cancellingId === a.id}
                        onPress={() => void handleCancel(a.id)}
                        style={{
                          marginTop: 8,
                          alignSelf: 'flex-start',
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: '#DC2626',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: fontFamilies.display,
                            fontSize: 12.5,
                            fontWeight: '600',
                            color: '#DC2626',
                          }}
                        >
                          {cancellingId === a.id ? 'Cancelling…' : 'Cancel appointment'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </DepthCard>
            </Pressable>
          </FadeReveal>
        );
      })}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  skeletonWrap: { gap: 12 },
  noticeBanner: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  emptyState: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 20, paddingVertical: 38, paddingHorizontal: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  emptySub: { fontFamily: fontFamilies.sans, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  rowCard: { gap: 12 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dateBadge: { width: 58, height: 64, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dateMonth: { fontFamily: fontFamilies.display, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6 },
  dateDay: { fontFamily: fontFamilies.display, fontSize: 22, fontWeight: '700', marginTop: -2 },
  rowCopy: { flex: 1, gap: 3 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowTitle: { fontFamily: fontFamilies.display, fontSize: 16.5, fontWeight: '700', flex: 1 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  detailPanel: { borderTopWidth: 1, paddingTop: 10, gap: 4 },
  detailLabel: { fontFamily: fontFamilies.display, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5 },
});
