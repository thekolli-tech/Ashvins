import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { MedicinePlanView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { isPreviewOtpEnabled, useAuth } from '../../src/services/auth-context';
import {
  checkNativeExactAlarmPermission,
  isNativeReminderEngineAvailable,
  requestNativeExactAlarmPermission,
  scheduleNativeMedicineReminder,
  syncExactAlarmPermissionOnResume,
  type NativeExactAlarmStatus,
} from '../../src/services/native-reminder-engine';
import { addUniqueSortedTime, format12HourDisplay } from '../../src/services/time-format';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { ClockTimePicker } from '../../src/components/ClockTimePicker';
import { FadeReveal, SkeletonBlock } from '../../src/components/Motion';

type SourceFilter = 'all' | 'PROVIDER_ISSUED' | 'PATIENT_ENTERED';

export default function MedicinesScreen() {
  const t = getMessages('en');
  const { isDevPreview } = useAuth();
  const { theme } = useTheme();
  const [plans, setPlans] = useState<MedicinePlanView[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SourceFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [selectedTimes, setSelectedTimes] = useState<string[]>(['08:00']);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [alarmPerm, setAlarmPerm] = useState<NativeExactAlarmStatus | null>(null);
  const [alarmStatusNote, setAlarmStatusNote] = useState<string | null>(null);
  const prevExactRef = useRef<boolean | null>(null);

  useEffect(() => {
    mobileApiClient
      .listMedicinePlans()
      .then(setPlans)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  useEffect(() => {
    if (!isNativeReminderEngineAvailable()) return;
    let mounted = true;
    void checkNativeExactAlarmPermission().then((status) => {
      if (!mounted) return;
      prevExactRef.current = status.canScheduleExactAlarms;
      setAlarmPerm(status);
    });

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      void syncExactAlarmPermissionOnResume(prevExactRef.current).then(({ status, rescheduled }) => {
        if (!mounted) return;
        const wasExact = prevExactRef.current;
        prevExactRef.current = status.canScheduleExactAlarms;
        setAlarmPerm(status);
        if (status.canScheduleExactAlarms && rescheduled && wasExact === false) {
          setAlarmStatusNote(
            `Precise reminders enabled. Rescheduled ${rescheduled.rescheduledCount} active reminder(s) as exact alarms.`,
          );
        } else if (!status.canScheduleExactAlarms && wasExact === true) {
          setAlarmStatusNote('Precise alarm access was turned off. Active reminders are using inexact fallback.');
        }
      });
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const handleEnablePreciseReminders = async () => {
    try {
      const alreadyGranted = await requestNativeExactAlarmPermission();
      if (alreadyGranted) {
        const { status, rescheduled } = await syncExactAlarmPermissionOnResume(prevExactRef.current);
        prevExactRef.current = status.canScheduleExactAlarms;
        setAlarmPerm(status);
        setAlarmStatusNote(
          rescheduled
            ? `Precise reminders active (${rescheduled.exactCount} exact alarm(s)).`
            : 'Precise reminders are enabled.',
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to open Alarms & Reminders settings on this device.',
      );
    }
  };

  const filtered = useMemo(() => {
    if (filter === 'all') return plans;
    return plans.filter((p) => p.sourceType === filter);
  }, [plans, filter]);

  const handleSaveMedicine = async () => {
    if (saving) return;
    if (name.trim().length < 2) {
      setFormError('Please enter a medicine name (at least 2 characters).');
      return;
    }
    setFormError(null);
    const today = new Date().toISOString().slice(0, 10);

    if (isDevPreview && isPreviewOtpEnabled) {
      const item: MedicinePlanView = {
        id: `local-${Date.now()}`,
        patientId: 'dev-preview-profile',
        medicineName: name.trim(),
        strength: strength.trim() || null,
        dosageForm: null,
        prescribedDose: null,
        instructions: instructions.trim() || null,
        schedule: { frequency: 'daily', times: selectedTimes, days: [1, 2, 3, 4, 5, 6, 7] },
        prescriberName: null,
        prescriptionId: null,
        sourceType: 'PATIENT_ENTERED',
        startDate: today,
        endDate: null,
        timezone: 'Asia/Kolkata',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setPlans((prev) => [item, ...prev]);
      setName('');
      setStrength('');
      setInstructions('');
      setShowAdd(false);
      return;
    }

    setSaving(true);
    try {
      const created = await mobileApiClient.createMedicinePlan({
        medicineName: name.trim(),
        strength: strength.trim() || undefined,
        instructions: instructions.trim() || undefined,
        schedule: { frequency: 'daily', times: selectedTimes, days: [1, 2, 3, 4, 5, 6, 7] },
        sourceType: 'PATIENT_ENTERED',
        startDate: today,
        timezone: 'Asia/Kolkata',
      });
      setPlans((prev) => [created, ...prev]);
      const reminderResult = await Promise.all(
        selectedTimes.map((hhmm) =>
          scheduleNativeMedicineReminder({
            id: `${created.id}-${hhmm}`,
            timeHhmm: hhmm,
            repeatDaily: true,
          }).catch((schedErr: unknown) => {
            setError(
              schedErr instanceof Error
                ? `Saved medicine plan, but local reminder scheduling failed: ${schedErr.message}`
                : 'Saved medicine plan, but local reminder scheduling failed.',
            );
            return null;
          }),
        ),
      );
      if (reminderResult.some((r) => r && !r.notificationsEnabled)) {
        setError('Saved medicine plan. Enable notifications in Android Settings to receive alerts.');
      } else if (reminderResult.some((r) => r && !r.exact)) {
        setError('Reminder scheduled (inexact fallback). Enable Alarms & Reminders in Settings for exact timing.');
      } else if (reminderResult.every((r) => r !== null)) {
        setError(null);
      }
      setName('');
      setStrength('');
      setInstructions('');
      setShowAdd(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to save medicine plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      mode="patient"
      activeTab="medicines"
      title={t.medicines.title}
      subtitle="Expand any regimen to inspect timing, source attribution, and instructions."
      rightAction={
        <Pressable accessibilityRole="button" onPress={() => setShowAdd((v) => !v)} style={styles.addChip}>
          <Text style={styles.addChipText}>{showAdd ? 'Close' : '+ Add'}</Text>
        </Pressable>
      }
    >
      {/* Exact-Alarm Permission Card */}
      {isNativeReminderEngineAvailable() && alarmPerm && !alarmPerm.canScheduleExactAlarms ? (
        <FadeReveal delay={0}>
          <DepthCard style={styles.formCard}>
            <Text style={[styles.formTitle, { color: theme.text }]}>Enable precise reminders</Text>
            <Text style={[styles.formNote, { color: theme.textMuted }]}>
              Exact-alarm access lets medicine reminders arrive at their exact scheduled time instead of a delayed window.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleEnablePreciseReminders()}
              style={styles.saveBtn}
            >
              <Text style={styles.saveBtnText}>Enable precise reminders</Text>
            </Pressable>
          </DepthCard>
        </FadeReveal>
      ) : null}

      {alarmStatusNote ? (
        <DepthCard style={styles.formCard}>
          <Text style={[styles.formNote, { color: theme.text }]}>{alarmStatusNote}</Text>
        </DepthCard>
      ) : null}

      {/* Collapsible Composer */}
      {showAdd ? (
        <FadeReveal delay={0}>
          <DepthCard style={styles.formCard}>
            <Text style={[styles.formTitle, { color: theme.text }]}>Add personal reminder</Text>
            <Text style={[styles.formNote, { color: theme.textMuted }]}>
              Stored as patient-entered. Jiya One never modifies prescriptions or doses.
            </Text>
            <View style={styles.formRow}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Medicine name"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1.5, backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={strength}
                onChangeText={setStrength}
                placeholder="500 mg"
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { flex: 1, backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.presetRow}>
              {selectedTimes.map((hhmm) => (
                <Pressable
                  key={hhmm}
                  accessibilityRole="button"
                  onPress={() => {
                    if (selectedTimes.length > 1) {
                      setSelectedTimes((prev) => prev.filter((t) => t !== hhmm));
                    }
                  }}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: brandColors.pulseOrange,
                      borderColor: brandColors.pulseOrange,
                    },
                  ]}
                >
                  <Text style={[styles.presetText, { color: '#FFFFFF' }]}>
                    {format12HourDisplay(hhmm)}
                    {selectedTimes.length > 1 ? '  ×' : ''}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => setPickerVisible(true)}
                style={[
                  styles.presetChip,
                  { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.presetText, { color: theme.text }]}>+ Pick time (12-hr)</Text>
              </Pressable>
            </View>
            <ClockTimePicker
              visible={pickerVisible}
              initialTime24={selectedTimes[selectedTimes.length - 1] ?? '08:00'}
              onCancel={() => setPickerVisible(false)}
              onConfirm={(time24) => {
                setSelectedTimes((prev) => addUniqueSortedTime(prev, time24));
                setPickerVisible(false);
              }}
            />
            <TextInput
              value={instructions}
              onChangeText={setInstructions}
              placeholder="Instructions as prescribed (optional)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
            />
            {formError ? (
              <Text style={{ color: '#DC2626', fontFamily: fontFamilies.sans, fontSize: 13 }}>
                {formError}
              </Text>
            ) : null}
            <Pressable
              disabled={saving}
              style={[styles.saveBtn, saving && { opacity: 0.7 }]}
              onPress={() => void handleSaveMedicine()}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save reminder'}</Text>
            </Pressable>
          </DepthCard>
        </FadeReveal>
      ) : null}

      {/* Source Filter Tabs */}
      <View style={styles.filterRow}>
        {(
          [
            { id: 'all', label: `All (${plans.length})` },
            { id: 'PROVIDER_ISSUED', label: t.medicines.providerIssued },
            { id: 'PATIENT_ENTERED', label: t.medicines.patientEntered },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setFilter(tab.id)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? brandColors.pulseOrange : theme.surface,
                  borderColor: active ? brandColors.pulseOrange : theme.border,
                },
              ]}
            >
              <Text style={[styles.filterText, { color: active ? '#FFFFFF' : theme.textSecondary }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.skeletonWrap}>
          <SkeletonBlock height={76} />
          <SkeletonBlock height={76} />
        </View>
      ) : null}

      {error && plans.length === 0 ? (
        <View style={[styles.noticeBanner, { borderColor: 'rgba(245,158,11,0.35)', backgroundColor: theme.surfaceAlt }]}>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary }]}>{error}</Text>
        </View>
      ) : null}

      {!loading && filtered.length === 0 ? (
        <View style={[styles.emptyState, { borderColor: theme.border }]}>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>{t.medicines.empty}</Text>
          <Text style={[styles.emptySub, { color: theme.textMuted }]}>
            Tap + Add above to record a personal reminder schedule.
          </Text>
        </View>
      ) : null}

      {/* Structured Expandable Regimen List */}
      {!loading && filtered.length > 0 ? (
        <View style={[styles.listShell, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {filtered.map((p, idx) => {
            const expanded = expandedId === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => setExpandedId(expanded ? null : p.id)}
                style={[
                  styles.regimenRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <View style={styles.rowTop}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.rowTitle, { color: theme.text }]}>
                      {p.medicineName} {p.strength ? `· ${p.strength}` : ''}
                    </Text>
                    <Text style={[styles.rowMeta, { color: theme.textMuted }]}>
                      {p.schedule.times.join(', ')} · {p.schedule.frequency} · {p.timezone}
                    </Text>
                  </View>
                  <StatusPill
                    label={p.sourceType === 'PROVIDER_ISSUED' ? 'Prescribed' : 'Personal'}
                    tone={p.sourceType === 'PROVIDER_ISSUED' ? 'success' : 'accent'}
                  />
                </View>

                {expanded ? (
                  <View style={[styles.expandedDrawer, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                    <Text style={[styles.drawerLabel, { color: theme.textMuted }]}>INSTRUCTIONS</Text>
                    <Text style={[styles.drawerBody, { color: theme.text }]}>
                      {p.instructions ?? 'No additional instructions recorded.'}
                    </Text>
                    <Text style={[styles.drawerMeta, { color: theme.textMuted }]}>
                      Start: {p.startDate} {p.endDate ? `· End: ${p.endDate}` : '· Ongoing'}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  addChip: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: brandColors.pulseOrange, justifyContent: 'center' },
  addChipText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  formCard: { gap: 10 },
  formTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  formNote: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
  formRow: { flexDirection: 'row', gap: 10 },
  input: { minHeight: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 13, fontFamily: fontFamilies.sans, fontSize: 14 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  presetText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  saveBtn: { minHeight: 44, borderRadius: 12, backgroundColor: brandColors.pulseOrange, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14.5, fontWeight: '600' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  filterText: { fontFamily: fontFamilies.display, fontSize: 12.5, fontWeight: '600' },
  skeletonWrap: { gap: 12 },
  noticeBanner: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  emptyState: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 20, paddingVertical: 38, paddingHorizontal: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  emptySub: { fontFamily: fontFamilies.sans, fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  listShell: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  regimenRow: { padding: 16, gap: 10 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowLeft: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fontFamilies.display, fontSize: 16, fontWeight: '700' },
  rowMeta: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
  expandedDrawer: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  drawerLabel: { fontFamily: fontFamilies.display, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5 },
  drawerBody: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 19 },
  drawerMeta: { fontFamily: fontFamilies.sans, fontSize: 12, marginTop: 2 },
});
