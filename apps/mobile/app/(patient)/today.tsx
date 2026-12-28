import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { CareAlertView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { AnimatedProgressBar, FadeReveal, PulseBeacon, SkeletonBlock } from '../../src/components/Motion';

type DaySegment = 'all' | 'morning' | 'afternoon' | 'evening';
type ActionState = 'taken' | 'later' | 'skipped';

const SEGMENTS: Array<{ id: DaySegment; label: string }> = [
  { id: 'all', label: 'All day' },
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
];

function getHour(iso: string): number {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 8 : d.getHours();
}

function getSegment(iso: string): Exclude<DaySegment, 'all'> {
  const h = getHour(iso);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export default function TodayScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [alerts, setAlerts] = useState<CareAlertView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [segment, setSegment] = useState<DaySegment>('all');
  const [statuses, setStatuses] = useState<Record<string, ActionState>>({});

  useEffect(() => {
    mobileApiClient
      .listCareAlerts()
      .then(setAlerts)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const filtered = useMemo(() => {
    if (segment === 'all') return alerts;
    return alerts.filter((a) => getSegment(a.scheduledAt) === segment);
  }, [alerts, segment]);

  const takenCount = Object.values(statuses).filter((s) => s === 'taken').length;
  const totalCount = alerts.length;
  const progress = totalCount > 0 ? takenCount / totalCount : 0;

  return (
    <AppShell
      mode="patient"
      activeTab="today"
      title={t.home.today}
      subtitle="A calm, chronological timeline of your daily care reminders."
    >
      {/* Editorial Daily Progress Strip */}
      <FadeReveal delay={0}>
        <DepthCard style={styles.summaryStrip}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryLeft}>
              <PulseBeacon color={takenCount > 0 ? '#10B981' : brandColors.pulseOrange} size={7} />
              <Text style={[styles.summaryEyebrow, { color: theme.textMuted }]}>
                Daily Progress
              </Text>
            </View>
            <Text style={[styles.summaryStat, { color: theme.text }]}>
              {takenCount} of {totalCount} completed
            </Text>
          </View>
          <AnimatedProgressBar
            progress={progress}
            height={7}
            color={progress >= 1 ? '#10B981' : brandColors.pulseOrange}
          />
        </DepthCard>
      </FadeReveal>

      {/* Time-of-day Segmented Filter */}
      <View style={[styles.segmentBar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {SEGMENTS.map((seg) => {
          const active = segment === seg.id;
          return (
            <Pressable
              key={seg.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setSegment(seg.id)}
              style={[
                styles.segmentItem,
                active && { backgroundColor: brandColors.pulseOrange },
              ]}
            >
              <Text style={[styles.segmentText, { color: active ? '#FFFFFF' : theme.textSecondary }]}>
                {seg.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Loading Skeleton */}
      {loading ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBlock height={92} />
          <SkeletonBlock height={92} />
        </View>
      ) : null}

      {error ? (
        <View style={[styles.noticeBanner, { borderColor: 'rgba(245,158,11,0.35)', backgroundColor: theme.surfaceAlt }]}>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.noticeText, { color: theme.textSecondary }]}>{error}</Text>
        </View>
      ) : null}

      {/* Editorial Empty State */}
      {!loading && filtered.length === 0 ? (
        <FadeReveal delay={60}>
          <View style={[styles.emptyState, { borderColor: theme.border }]}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {segment === 'all' ? t.reminders.empty : `No ${segment} reminders scheduled.`}
            </Text>
            <Text style={[styles.emptySub, { color: theme.textMuted }]}>
              Reminders stay private on your lock screen and recover automatically after device restarts.
            </Text>
          </View>
        </FadeReveal>
      ) : null}

      {/* Visual Timeline Rail */}
      {!loading && filtered.length > 0 ? (
        <View style={styles.timeline}>
          {filtered.map((alert, idx) => {
            const localStatus = statuses[alert.id];
            const dotColor =
              localStatus === 'taken'
                ? '#10B981'
                : localStatus === 'skipped'
                  ? '#EF4444'
                  : localStatus === 'later'
                    ? '#F59E0B'
                    : brandColors.pulseOrange;
            return (
              <FadeReveal key={alert.id} delay={idx * 40}>
                <View style={styles.tlRow}>
                  <View style={styles.railCol}>
                    <View style={[styles.railDot, { backgroundColor: dotColor }]} />
                    {idx < filtered.length - 1 ? (
                      <View style={[styles.railLine, { backgroundColor: theme.border }]} />
                    ) : null}
                  </View>

                  <DepthCard style={styles.tlCard}>
                    <View style={styles.tlHeader}>
                      <View style={styles.tlTitleWrap}>
                        <Text style={[styles.tlTime, { color: dotColor }]}>
                          {alert.scheduledAt} · {alert.timezone}
                        </Text>
                        <Text style={[styles.tlTitle, { color: theme.text }]}>{alert.title}</Text>
                      </View>
                      <StatusPill
                        label={localStatus ? localStatus.toUpperCase() : alert.status}
                        tone={
                          localStatus === 'taken'
                            ? 'success'
                            : localStatus === 'skipped'
                              ? 'danger'
                              : localStatus === 'later'
                                ? 'warning'
                                : 'accent'
                        }
                      />
                    </View>
                    <Text style={[styles.tlBody, { color: theme.textSecondary }]}>
                      {alert.safeMessage}
                    </Text>
                    <View style={styles.actions}>
                      {(['taken', 'later', 'skipped'] as const).map((action) => {
                        const selected = localStatus === action;
                        return (
                          <Pressable
                            key={action}
                            onPress={() => setStatuses((prev) => ({ ...prev, [alert.id]: action }))}
                            style={[
                              styles.actionBtn,
                              {
                                backgroundColor: selected ? dotColor : theme.surfaceAlt,
                                borderColor: selected ? dotColor : theme.border,
                              },
                            ]}
                          >
                            <Text style={[styles.actionText, { color: selected ? '#FFFFFF' : theme.text }]}>
                              {action === 'taken'
                                ? t.reminders.taken
                                : action === 'later'
                                  ? t.reminders.later
                                  : t.reminders.skipped}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </DepthCard>
                </View>
              </FadeReveal>
            );
          })}
        </View>
      ) : null}

      <Text style={[styles.footnote, { color: theme.textMuted }]}>{t.reminders.forceStopNotice}</Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  summaryStrip: { gap: 10 },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryEyebrow: { fontFamily: fontFamilies.display, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  summaryStat: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '700' },
  segmentBar: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 4, gap: 4 },
  segmentItem: { flex: 1, minHeight: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  skeletonWrap: { gap: 12 },
  noticeBanner: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  noticeText: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 19 },
  emptyState: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 20, paddingVertical: 38, paddingHorizontal: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptySub: { fontFamily: fontFamilies.sans, fontSize: 13.5, textAlign: 'center', lineHeight: 20, maxWidth: 360 },
  timeline: { gap: 0 },
  tlRow: { flexDirection: 'row', gap: 12 },
  railCol: { width: 16, alignItems: 'center', paddingTop: 22 },
  railDot: { width: 11, height: 11, borderRadius: 999 },
  railLine: { width: 2, flex: 1, marginTop: 6 },
  tlCard: { flex: 1, gap: 8, marginBottom: 12 },
  tlHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  tlTitleWrap: { flex: 1, gap: 2 },
  tlTime: { fontFamily: fontFamilies.display, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.2 },
  tlTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  tlBody: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  actionBtn: { flex: 1, minHeight: 40, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: fontFamilies.display, fontSize: 13, fontWeight: '600' },
  footnote: { fontFamily: fontFamilies.sans, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
});
