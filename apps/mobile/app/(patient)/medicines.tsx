import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { MedicinePlanView } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function MedicinesScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [plans, setPlans] = useState<MedicinePlanView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [time, setTime] = useState('08:00');

  useEffect(() => {
    mobileApiClient
      .listMedicinePlans()
      .then(setPlans)
      .catch(() => setError(t.home.offlineNotice))
      .finally(() => setLoading(false));
  }, [t.home.offlineNotice]);

  const addLocalPreview = () => {
    if (name.trim().length < 2) return;
    const item: MedicinePlanView = {
      id: `local-${Date.now()}`,
      patientId: 'dev-preview-profile',
      medicineName: name.trim(),
      strength: strength.trim() || null,
      dosageForm: null,
      prescribedDose: null,
      instructions: null,
      schedule: { frequency: 'daily', times: [time.trim() || '08:00'], days: [1, 2, 3, 4, 5, 6, 7] },
      prescriberName: null,
      prescriptionId: null,
      sourceType: 'PATIENT_ENTERED',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: null,
      timezone: 'Asia/Kolkata',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setPlans((prev) => [item, ...prev]);
    setName('');
    setStrength('');
    setShowAdd(false);
  };

  return (
    <AppShell
      mode="patient"
      activeTab="medicines"
      title={t.medicines.title}
      subtitle="Keep prescribed and personal medicine schedules organized safely."
      rightAction={
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowAdd((v) => !v)}
          style={styles.addChip}
        >
          <Text style={styles.addChipText}>{showAdd ? 'Close' : '+ Add'}</Text>
        </Pressable>
      }
    >
      {showAdd ? (
        <DepthCard style={styles.formCard}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Add medicine reminder</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Medicine name"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
          />
          <View style={styles.formRow}>
            <TextInput
              value={strength}
              onChangeText={setStrength}
              placeholder="Strength (e.g. 500 mg)"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, styles.half, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
            />
            <TextInput
              value={time}
              onChangeText={setTime}
              placeholder="08:00"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, styles.half, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <Pressable style={styles.saveBtn} onPress={addLocalPreview}>
            <Text style={styles.saveBtnText}>Save reminder</Text>
          </Pressable>
        </DepthCard>
      ) : null}

      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error && plans.length === 0 ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}
      {!loading && plans.length === 0 ? (
        <DepthCard>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t.medicines.empty}</Text>
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 4 }]}>
            Tap + Add above to record a medicine reminder.
          </Text>
        </DepthCard>
      ) : null}

      {plans.map((p) => (
        <DepthCard key={p.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {p.medicineName} {p.strength ?? ''}
            </Text>
            <StatusPill
              label={p.sourceType === 'PROVIDER_ISSUED' ? t.medicines.providerIssued : t.medicines.patientEntered}
              tone={p.sourceType === 'PROVIDER_ISSUED' ? 'success' : 'accent'}
            />
          </View>
          <Text style={[styles.meta, { color: theme.textMuted }]}>
            Times: {p.schedule.times.join(', ')} · {p.timezone}
          </Text>
          {p.instructions ? <Text style={[styles.body, { color: theme.textSecondary }]}>{p.instructions}</Text> : null}
        </DepthCard>
      ))}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  addChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: brandColors.pulseOrange,
    justifyContent: 'center',
  },
  addChipText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  formCard: { gap: 10 },
  formRow: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontFamily: fontFamilies.sans,
    fontSize: 14,
  },
  saveBtn: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: brandColors.pulseOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14.5, fontWeight: '600' },
  card: { gap: 6 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700', flex: 1 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 13 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
});
