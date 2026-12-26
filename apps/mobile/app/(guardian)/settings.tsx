import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { useAuth } from '../../src/services/auth-context';

export default function GuardianSettingsScreen() {
  const { user, logout } = useAuth();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Guardian Settings</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{user?.fullName ?? 'Guardian'}</Text>
        <Text style={styles.cardBody}>
          Notification, language, and accessibility preferences apply only to your guardian account.
        </Text>
      </View>
      <Pressable
        style={styles.signOutBtn}
        onPress={async () => {
          await logout();
          router.replace('/(auth)/welcome');
        }}
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian, marginBottom: spacing.md },
  card: { backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md },
  cardTitle: { fontSize: typography.fontSize.bodyLarge, fontWeight: '700', color: brandColors.obsidian },
  cardBody: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, marginTop: spacing.xs, lineHeight: 22 },
  signOutBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, borderRadius: 12, borderWidth: 1.5, borderColor: lightTheme.danger, justifyContent: 'center', alignItems: 'center' },
  signOutText: { color: lightTheme.danger, fontSize: typography.fontSize.body, fontWeight: '700' },
  backBtn: { marginTop: spacing.md, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
