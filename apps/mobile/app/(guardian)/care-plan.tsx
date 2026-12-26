import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { GuardianInvitationView, GuardianPatientOverview } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';

export default function GuardianCarePlanScreen() {
  const t = getMessages('en');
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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t.guardian.carePlan}</Text>

      {patients.length > 1 ? (
        <View style={styles.patientRow}>
          {patients.map((p) => (
            <Pressable
              key={p.id}
              style={[styles.chip, selectedPatientId === p.patientId && styles.chipActive]}
              onPress={() => setSelectedPatientId(p.patientId)}
            >
              <Text style={styles.chipText}>{p.relationship}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {loading ? <ActivityIndicator size="large" color={brandColors.pulseOrange} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && patients.length === 0 ? (
        <Text style={styles.empty}>{t.guardian.noPatients}</Text>
      ) : null}

      {overview ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Medicines (Read-only)</Text>
            {overview.permissions.medicines === 'not_shared' ? (
              <Text style={styles.muted}>{t.guardian.notShared}</Text>
            ) : overview.medicines.length === 0 ? (
              <Text style={styles.muted}>No medicine plans recorded.</Text>
            ) : (
              overview.medicines.map((m) => (
                <Text key={m.id} style={styles.item}>
                  • {m.medicineName} {m.strength ?? ''} ({m.schedule.times.join(', ')})
                </Text>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Appointments</Text>
            {overview.permissions.appointments === 'not_shared' ? (
              <Text style={styles.muted}>{t.guardian.notShared}</Text>
            ) : overview.appointments.length === 0 ? (
              <Text style={styles.muted}>No upcoming appointments.</Text>
            ) : (
              overview.appointments.map((a) => (
                <Text key={a.id} style={styles.item}>
                  • {a.title} ({a.scheduledStart})
                </Text>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t.guardian.noteLabel}</Text>
            {overview.permissions.careStatus === 'not_shared' ? (
              <Text style={styles.muted}>{t.guardian.notShared}</Text>
            ) : (
              <>
                {overview.careNotes.map((n) => (
                  <Text key={n.id} style={styles.item}>
                    • [{n.sourceLabel}] {n.note}
                  </Text>
                ))}
                <TextInput
                  style={styles.input}
                  placeholder="Add a family care note…"
                  value={noteText}
                  onChangeText={setNoteText}
                />
                <Pressable style={styles.addBtn} onPress={() => void handleAddNote()}>
                  <Text style={styles.addText}>Save guardian note</Text>
                </Pressable>
              </>
            )}
          </View>
        </>
      ) : null}

      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.md },
  patientRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: { borderWidth: 1, borderColor: lightTheme.border, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: lightTheme.surface },
  chipActive: { borderColor: brandColors.pulseOrange, backgroundColor: lightTheme.accentSoft },
  chipText: { fontWeight: '600', color: brandColors.obsidian },
  empty: { color: lightTheme.textSecondary, fontSize: typography.fontSize.bodyLarge },
  error: { color: lightTheme.danger, fontSize: typography.fontSize.body, marginBottom: spacing.sm },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.xs },
  muted: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary },
  item: { fontSize: typography.fontSize.body, color: brandColors.obsidian, marginTop: spacing.xs },
  input: { marginTop: spacing.sm, borderWidth: 1, borderColor: lightTheme.border, borderRadius: 10, padding: spacing.sm, minHeight: 48, color: brandColors.obsidian },
  addBtn: { marginTop: spacing.sm, minHeight: accessibility.minTouchTarget, backgroundColor: brandColors.pulseOrange, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  addText: { color: '#FFFFFF', fontWeight: '700' },
  backBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
