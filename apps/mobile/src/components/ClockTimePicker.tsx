import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { from24HourString, to24HourString, type Meridiem } from '../services/time-format';
import { useTheme } from '../services/theme-context';

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const QUICK_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export interface ClockTimePickerProps {
  visible: boolean;
  initialTime24: string;
  onCancel: () => void;
  onConfirm: (time24: string) => void;
}

export function ClockTimePicker({
  visible,
  initialTime24,
  onCancel,
  onConfirm,
}: ClockTimePickerProps) {
  const { theme } = useTheme();
  const initial = from24HourString(initialTime24);
  const [hour12, setHour12] = useState<number>(initial.hour12);
  const [minute, setMinute] = useState<number>(initial.minute);
  const [meridiem, setMeridiem] = useState<Meridiem>(initial.meridiem);
  const [minuteText, setMinuteText] = useState<string>(String(initial.minute).padStart(2, '0'));

  const handleMinuteText = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteText(digits);
    const parsed = Number(digits);
    if (digits.length > 0 && Number.isFinite(parsed) && parsed >= 0 && parsed <= 59) {
      setMinute(parsed);
    }
  };

  const handleSelectQuickMinute = (m: number) => {
    setMinute(m);
    setMinuteText(String(m).padStart(2, '0'));
  };

  const previewLabel = `${hour12}:${String(minute).padStart(2, '0')} ${meridiem}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => undefined}
        >
          <Text style={[styles.heading, { color: theme.text }]}>Select reminder time</Text>

          {/* Live Preview + Explicit AM / PM Toggle */}
          <View style={styles.previewRow}>
            <View style={[styles.timeDisplay, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
              <Text style={[styles.timeDisplayText, { color: theme.text }]}>{previewLabel}</Text>
            </View>
            <View style={[styles.meridiemWrap, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
              {(['AM', 'PM'] as const).map((m) => {
                const active = meridiem === m;
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${m}`}
                    onPress={() => setMeridiem(m)}
                    style={[
                      styles.meridiemBtn,
                      active && { backgroundColor: brandColors.pulseOrange },
                    ]}
                  >
                    <Text
                      style={[
                        styles.meridiemText,
                        { color: active ? '#FFFFFF' : theme.textSecondary },
                      ]}
                    >
                      {m}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 12-Hour Dial Grid (1–12) */}
          <Text style={[styles.label, { color: theme.textMuted }]}>HOUR (1–12)</Text>
          <View style={styles.grid}>
            {HOURS_12.map((h) => {
              const active = hour12 === h;
              return (
                <Pressable
                  key={h}
                  accessibilityRole="button"
                  onPress={() => setHour12(h)}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: active ? brandColors.pulseOrange : theme.surfaceAlt,
                      borderColor: active ? brandColors.pulseOrange : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.cellText, { color: active ? '#FFFFFF' : theme.text }]}>
                    {h}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Exact Minute Numeric Entry + Quick 5-Minute Picks */}
          <View style={styles.minuteHeader}>
            <Text style={[styles.label, { color: theme.textMuted }]}>MINUTE (00–59)</Text>
            <TextInput
              accessibilityLabel="Exact minute 00 to 59"
              keyboardType="number-pad"
              maxLength={2}
              value={minuteText}
              onChangeText={handleMinuteText}
              style={[
                styles.minuteInput,
                { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text },
              ]}
            />
          </View>
          <View style={styles.grid}>
            {QUICK_MINUTES.map((m) => {
              const active = minute === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  onPress={() => handleSelectQuickMinute(m)}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: active ? theme.text : theme.surfaceAlt,
                      borderColor: active ? theme.text : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.cellText, { color: active ? theme.bg : theme.textSecondary }]}>
                    {String(m).padStart(2, '0')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelBtn}>
              <Text style={[styles.cancelText, { color: theme.textMuted }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onConfirm(to24HourString({ hour12, minute, meridiem }))}
              style={styles.confirmBtn}
            >
              <Text style={styles.confirmText}>Set {previewLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,17,21,0.55)', justifyContent: 'center', padding: 18 },
  card: { borderWidth: 1, borderRadius: 22, padding: 18, gap: 12 },
  heading: { fontFamily: fontFamilies.display, fontSize: 18, fontWeight: '700' },
  previewRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  timeDisplay: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  timeDisplayText: { fontFamily: fontFamilies.display, fontSize: 24, fontWeight: '700' },
  meridiemWrap: { flexDirection: 'row', borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  meridiemBtn: { paddingHorizontal: 14, paddingVertical: 13 },
  meridiemText: { fontFamily: fontFamilies.display, fontSize: 13.5, fontWeight: '700' },
  label: { fontFamily: fontFamilies.display, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  cell: { width: '22.8%', borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  cellText: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '600' },
  minuteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  minuteInput: { width: 64, height: 38, borderWidth: 1, borderRadius: 10, textAlign: 'center', fontFamily: fontFamilies.display, fontSize: 16, fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  cancelText: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '600' },
  confirmBtn: { backgroundColor: brandColors.pulseOrange, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  confirmText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
