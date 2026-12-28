import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { FadeReveal } from '../../src/components/Motion';

type CheckinMood = 'doing_well' | 'need_assistance' | 'not_well';

const MOODS: Array<{ id: CheckinMood; label: string; desc: string; color: string }> = [
  { id: 'doing_well', label: 'Doing well', desc: 'Comfortable and following routine', color: '#10B981' },
  { id: 'need_assistance', label: 'Need assistance', desc: 'Would like help with a care task', color: '#F59E0B' },
  { id: 'not_well', label: 'Not feeling well', desc: 'Follow up kindly or contact a doctor', color: '#EF4444' },
];

export default function GuardianCheckinsScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [selected, setSelected] = useState<CheckinMood>('doing_well');
  const [note, setNote] = useState('');
  const [history, setHistory] = useState<Array<{ id: string; mood: CheckinMood; note: string; at: string }>>([]);

  const logCheckin = () => {
    setHistory((prev) => [
      { id: `${Date.now()}`, mood: selected, note: note.trim(), at: new Date().toLocaleTimeString() },
      ...prev,
    ]);
    setNote('');
  };

  return (
    <AppShell
      mode="guardian"
      activeTab="checkins"
      title={t.guardian.checkins}
      subtitle="Daily well-being check-ins shared only with patient VIEW_CARE_STATUS consent."
    >
      <FadeReveal delay={0}>
        <DepthCard style={styles.card}>
          <View style={styles.headRow}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Log check-in note</Text>
            <StatusPill label="Guardian-entered" tone="accent" />
          </View>
          <View style={styles.moodGrid}>
            {MOODS.map((m) => {
              const active = selected === m.id;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => setSelected(m.id)}
                  style={[
                    styles.moodCard,
                    {
                      backgroundColor: active ? `${m.color}14` : theme.surfaceAlt,
                      borderColor: active ? m.color : theme.border,
                    },
                  ]}
                >
                  <View style={[styles.dot, { backgroundColor: m.color }]} />
                  <Text style={[styles.moodLabel, { color: theme.text }]}>{m.label}</Text>
                  <Text style={[styles.moodDesc, { color: theme.textMuted }]}>{m.desc}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Optional non-clinical note (e.g. Spoke on phone this morning)…"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
          />
          <Pressable style={styles.saveBtn} onPress={logCheckin}>
            <Text style={styles.saveText}>Record local preview check-in</Text>
          </Pressable>
        </DepthCard>
      </FadeReveal>

      {history.length > 0 ? (
        <View style={[styles.histShell, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {history.map((h, idx) => {
            const info = MOODS.find((m) => m.id === h.mood)!;
            return (
              <View key={h.id} style={[styles.histRow, idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}>
                <View style={[styles.dot, { backgroundColor: info.color }]} />
                <View style={styles.histCopy}>
                  <Text style={[styles.moodLabel, { color: theme.text }]}>
                    {info.label} · {h.at}
                  </Text>
                  {h.note ? <Text style={[styles.moodDesc, { color: theme.textSecondary }]}>{h.note}</Text> : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      <Text style={[styles.note, { color: theme.textMuted }]}>{t.guardian.missedReminderNotice}</Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  moodCard: { flex: 1, minWidth: 140, borderWidth: 1.5, borderRadius: 14, padding: 12, gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 999 },
  moodLabel: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '700' },
  moodDesc: { fontFamily: fontFamilies.sans, fontSize: 12, lineHeight: 16 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 13, fontFamily: fontFamilies.sans, fontSize: 14 },
  saveBtn: { minHeight: 44, borderRadius: 12, backgroundColor: brandColors.pulseOrange, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  histShell: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  histCopy: { flex: 1, gap: 2 },
  note: { fontFamily: fontFamilies.sans, fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
});
