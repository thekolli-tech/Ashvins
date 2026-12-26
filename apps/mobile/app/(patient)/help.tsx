import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';

export default function NeedHelpScreen() {
  const t = getMessages('en');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t.safety.needHelpTitle}</Text>
      <View style={styles.alertCard}>
        <Text style={styles.alertTitle}>Emergency Services (India)</Text>
        <Text style={styles.alertBody}>
          Call 108 or 112 immediately for any urgent or life-threatening medical situation.
        </Text>
        <Text style={styles.alertNote}>{t.safety.emergencyNotice}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Reminder Reliability Notice</Text>
        <Text style={styles.cardBody}>{t.reminders.forceStopNotice}</Text>
      </View>

      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.md },
  alertCard: { backgroundColor: '#FEF2F2', borderColor: lightTheme.danger, borderWidth: 1.5, borderRadius: 14, padding: spacing.md, marginBottom: spacing.md },
  alertTitle: { fontSize: typography.fontSize.title, fontWeight: '700', color: lightTheme.danger },
  alertBody: { fontSize: typography.fontSize.bodyLarge, color: brandColors.obsidian, marginTop: spacing.xs, lineHeight: 24 },
  alertNote: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.sm, lineHeight: 18 },
  card: { backgroundColor: lightTheme.surface, borderColor: lightTheme.border, borderWidth: 1, borderRadius: 14, padding: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  cardBody: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, marginTop: spacing.xs, lineHeight: 22 },
  backBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
