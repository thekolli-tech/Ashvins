import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { AppointmentView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { FadeReveal, SkeletonBlock } from '../../src/components/Motion';

const VISIT_TYPES = ['consultation', 'lab_test', 'follow_up', 'vaccination'] as const;

function parseDateBadge(iso: string): { day: string; month: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: '--', month: 'TBD' };
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return { day: String(d.getDate()).padStart(2, '0'), month: months[d.getMonth()] ?? 'TBD' };
}

function buildIsoStart(dateStr: string, timeStr: string): string | null {
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
  const timeOk = /^\d{2}:\d{2}$/.test(timeStr.trim());
  if (!dateOk || !timeOk) return null;
  const iso = `${dateStr.trim()}T${timeStr.trim()}:00+05:30`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export default function AppointmentsScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [items, setItems] = useState<AppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Create / Reschedule form state
  const [showForm, setShowForm] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentView | null>(null);
  const [title, setTitle] = useState('');
  const [visitType, setVisitType] = useState<(typeof VISIT_TYPES)[number]>('consultation');
  const [dateStr, setDateStr] = useState('');
  const [timeStr, setTimeStr] = useState('10:00');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listAppointments()
      .then(setItems)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const resetForm = () => {
    setShowForm(false);
    setRescheduleTarget(null);
    setTitle('');
    setVisitType('consultation');
    setDateStr('');
    setTimeStr('10:00');
    setLocation('');
    setNotes('');
    setFormError(null);
  };

  const openReschedule = (a: AppointmentView) => {
    const d = new Date(a.scheduledStart);
    setRescheduleTarget(a);
    setTitle(a.title);
    setVisitType(
      VISIT_TYPES.includes(a.appointmentType as (typeof VISIT_TYPES)[number])
        ? (a.appointmentType as (typeof VISIT_TYPES)[number])
        : 'consultation',
    );
    setDateStr(Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10));
    setTimeStr('10:00');
    setLocation(a.location ?? '');
    setNotes(a.notes ?? '');
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setFormError(null);
    if (title.trim().length < 2) {
      setFormError('Please enter a visit title (at least 2 characters).');
      return;
    }
    const scheduledStart = buildIsoStart(dateStr, timeStr);
    if (!scheduledStart) {
      setFormError('Enter a valid date (YYYY-MM-DD) and time (HH:mm).');
      return;
    }

    setSaving(true);
    try {
      const created = await mobileApiClient.createAppointment({
        appointmentType: visitType,
        title: title.trim(),
        scheduledStart,
        timezone: 'Asia/Kolkata',
        ...(location.trim() ? { location: location.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });

      if (rescheduleTarget) {
        const cancelled = await mobileApiClient.cancelAppointment(rescheduleTarget.id).catch(() => null);
        setItems((prev) => [
          created,
          ...prev.map((item) => (cancelled && item.id === cancelled.id ? cancelled : item)),
        ]);
      } else {
        setItems((prev) => [created, ...prev]);
      }
      resetForm();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to save appointment right now.');
    } finally {
      setSaving(false);
    }
  };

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
      rightAction={
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (showForm) {
              resetForm();
            } else {
              setShowForm(true);
            }
          }}
          style={styles.newBtn}
        >
          <Text style={styles.newBtnText}>{showForm ? 'Close' : '+ New visit'}</Text>
        </Pressable>
      }
    >
      {showForm ? (
        <DepthCard style={styles.formCard}>
          <Text style={[styles.formTitle, { color: theme.text }]}>
            {rescheduleTarget ? 'Reschedule appointment' : 'Schedule new visit'}
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Visit title (e.g. Dr. Rao Cardiology)"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
          />
          <View style={styles.chipRow}>
            {VISIT_TYPES.map((vt) => {
              const active = visitType === vt;
              return (
                <Pressable
                  key={vt}
                  onPress={() => setVisitType(vt)}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: active ? brandColors.pulseOrange : theme.surfaceAlt,
                      borderColor: active ? brandColors.pulseOrange : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.typeChipText, { color: active ? '#FFFFFF' : theme.textSecondary }]}>
                    {vt.replace('_', ' ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.rowInputs}>
            <TextInput
              value={dateStr}
              onChangeText={setDateStr}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, styles.halfInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            />
            <TextInput
              value={timeStr}
              onChangeText={setTimeStr}
              placeholder="HH:mm"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, styles.halfInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Clinic or lab location (optional)"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
          />
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Notes (optional)"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
          />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => void handleSave()}
            style={styles.saveBtn}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.saveBtnText}>
                {rescheduleTarget ? 'Confirm reschedule' : 'Save appointment'}
              </Text>
            )}
          </Pressable>
        </DepthCard>
      ) : null}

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
                      <View style={styles.actionRow}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => openReschedule(a)}
                          style={[styles.secondaryAction, { borderColor: brandColors.pulseOrange }]}
                        >
                          <Text style={[styles.secondaryActionText, { color: brandColors.pulseOrange }]}>
                            Reschedule
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          disabled={cancellingId === a.id}
                          onPress={() => void handleCancel(a.id)}
                          style={[styles.secondaryAction, { borderColor: '#DC2626' }]}
                        >
                          <Text style={[styles.secondaryActionText, { color: '#DC2626' }]}>
                            {cancellingId === a.id ? 'Cancelling…' : 'Cancel appointment'}
                          </Text>
                        </Pressable>
                      </View>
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
  newBtn: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: brandColors.pulseOrange, justifyContent: 'center' },
  newBtnText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  formCard: { gap: 10 },
  formTitle: { fontFamily: fontFamilies.display, fontSize: 16.5, fontWeight: '700' },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: fontFamilies.sans, fontSize: 14 },
  rowInputs: { flexDirection: 'row', gap: 10 },
  halfInput: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  typeChipText: { fontFamily: fontFamilies.display, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  formError: { fontFamily: fontFamilies.sans, fontSize: 12.5, color: '#DC2626' },
  saveBtn: { minHeight: 44, borderRadius: 12, backgroundColor: brandColors.pulseOrange, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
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
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  secondaryAction: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1 },
  secondaryActionText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
});
