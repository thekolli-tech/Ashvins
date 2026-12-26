import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';

export default function GuardianCheckinsScreen() {
  const t = getMessages('en');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t.guardian.checkins}</Text>
      <View style={styles.card}>
        <Text style={styles.cardBody}>
          Daily check-ins and missed-reminder status are shown only when the patient grants VIEW_CARE_STATUS consent.
        </Text>
      </View>
      <Text style={styles.note}>{t.guardian.missedReminderNotice}</Text>
      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.md },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md, marginBottom: spacing.md },
  cardBody: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, lineHeight: 22 },
  note: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, lineHeight: 18 },
  backBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
