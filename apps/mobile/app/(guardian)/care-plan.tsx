import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { GuardianInvitationView, GuardianPatientOverview } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function GuardianCarePlanScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [patients, setPatients] = useState<GuardianInvitationView[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [overview, setOverview] = useState<GuardianPatientOverview | null>(null);
  const [noteText, setNoteText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApiClient
      .listGuardianRelationships()
      .then((rels) => {
        const active = rels.filter((r) => r.status === 'active');
        setPatients(active);
        if (active[0]) setSelectedPatientId(active[0].patientId);
      })
      .catch(() => setError('Unable to load connected patients.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedPatientId) return;
    setLoading(true);
    mobileApiClient
      .getGuardianPatientOverview(selectedPatientId)
      .then((ov) => {
        setOverview(ov);
        setError(null);
      })
      .catch(() => {
        setOverview(null);
        setError('Unable to load shared care plan for this patient.');
      })
      .finally(() => setLoading(false));
  }, [selectedPatientId]);

  const handleAddNote = async () => {
    if (!selectedPatientId || noteText.trim().length < 2) return;
    try {
      await mobileApiClient.createCareNote(selectedPatientId, {
        note: noteText.trim(),
        visibility: 'guardians',
      });
      setNoteText('');
      const refreshed = await mobileApiClient.getGuardianPatientOverview(selectedPatientId);
      setOverview(refreshed);
    } catch {
      setError('Not authorized to add a care note without patient consent.');
    }
  };

  const executeDeleteMedicine = async (medicinePlanId: string) => {
    if (!selectedPatientId) return;
    setError(null);
    try {
      await mobileApiClient.deleteGuardianPatientMedicine(selectedPatientId, medicinePlanId);
      const refreshed = await mobileApiClient.getGuardianPatientOverview(selectedPatientId);
      setOverview(refreshed);
    } catch {
      setError(
        'Cannot delete this reminder. Ask the patient to grant MANAGE_REMINDERS permission first.',
      );
    }
  };

  const confirmDeleteMedicine = (medicinePlanId: string, medicineName: string) => {
    if (Platform.OS === 'web') {
      void executeDeleteMedicine(medicinePlanId);
      return;
    }
    Alert.alert(
      'Delete reminder?',
      `Remove "${medicineName}" from this patient's reminders?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void executeDeleteMedicine(medicinePlanId);
          },
        },
      ],
    );
  };

  return (
    <AppShell
      mode="guardian"
      activeTab="care-plan"
      title={t.guardian.carePlan}
      subtitle="View only records and schedules explicitly shared by the patient."
    >
      {patients.length > 1 ? (
        <View style={styles.chipRow}>
          {patients.map((p) => {
            const active = selectedPatientId === p.patientId;
            return (
              <Pressable
                key={p.id}
                onPress={() => setSelectedPatientId(p.patientId)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? brandColors.pulseOrange : theme.surface,
                    borderColor: active ? brandColors.pulseOrange : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#FFFFFF' : theme.text }]}>
                  {p.relationship}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? (
        <DepthCard>
          <StatusPill label="Offline preview" tone="warning" />
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 8 }]}>{error}</Text>
        </DepthCard>
      ) : null}
      {!loading && patients.length === 0 ? (
        <DepthCard>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t.guardian.noPatients}</Text>
          <Text style={[styles.body, { color: theme.textSecondary, marginTop: 4 }]}>
            Once a patient invites you and grants consent, their shared care plan appears here.
          </Text>
        </DepthCard>
      ) : null}

      {overview ? (
        <>
          <DepthCard style={styles.card}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Medicines &amp; Reminders</Text>
            {overview.permissions.medicines === 'not_shared' ? (
              <Text style={[styles.body, { color: theme.textMuted }]}>{t.guardian.notShared}</Text>
            ) : overview.medicines.length === 0 ? (
              <Text style={[styles.body, { color: theme.textMuted }]}>No medicine plans recorded.</Text>
            ) : (
              overview.medicines.map((m) => (
                <View key={m.id} style={styles.medRow}>
                  <Text style={[styles.body, { color: theme.text, flex: 1 }]}>
                    • {m.medicineName} {m.strength ?? ''} ({m.schedule.times.join(', ')})
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${m.medicineName}`}
                    onPress={() => confirmDeleteMedicine(m.id, m.medicineName)}
                    style={styles.deleteBtn}
                  >
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                </View>
              ))
            )}
          </DepthCard>

          <DepthCard style={styles.card}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Appointments</Text>
            {overview.permissions.appointments === 'not_shared' ? (
              <Text style={[styles.body, { color: theme.textMuted }]}>{t.guardian.notShared}</Text>
            ) : overview.appointments.length === 0 ? (
              <Text style={[styles.body, { color: theme.textMuted }]}>No upcoming appointments.</Text>
            ) : (
              overview.appointments.map((a) => (
                <Text key={a.id} style={[styles.body, { color: theme.text }]}>
                  • {a.title} ({a.scheduledStart})
                </Text>
              ))
            )}
          </DepthCard>

          <DepthCard style={styles.card}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{t.guardian.noteLabel}</Text>
            {overview.permissions.careStatus === 'not_shared' ? (
              <Text style={[styles.body, { color: theme.textMuted }]}>{t.guardian.notShared}</Text>
            ) : (
              <>
                {overview.careNotes.map((n) => (
                  <Text key={n.id} style={[styles.body, { color: theme.text }]}>
                    • [{n.sourceLabel}] {n.note}
                  </Text>
                ))}
                <TextInput
                  style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
                  placeholder="Add a family care note…"
                  placeholderTextColor={theme.textMuted}
                  value={noteText}
                  onChangeText={setNoteText}
                />
                <Pressable style={styles.addBtn} onPress={() => void handleAddNote()}>
                  <Text style={styles.addText}>Save guardian note</Text>
                </Pressable>
              </>
            )}
          </DepthCard>
        </>
      ) : null}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontFamily: fontFamilies.display, fontSize: 13, fontWeight: '600' },
  card: { gap: 8 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: fontFamilies.sans, fontSize: 14 },
  addBtn: { minHeight: 44, backgroundColor: brandColors.pulseOrange, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  medRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  deleteBtn: {
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deleteText: { fontFamily: fontFamilies.display, color: '#B91C1C', fontSize: 12, fontWeight: '600' },
});
