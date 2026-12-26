import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { fontFamilies } from '@g-health/design-tokens';
import { useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function GuardianSettingsScreen() {
  const { user, logout } = useAuth();
  const { theme, isDark, toggleTheme } = useTheme();

  return (
    <AppShell
      mode="guardian"
      activeTab="settings"
      title="Guardian Settings"
      subtitle="Manage your account preferences and theme."
    >
      <DepthCard style={styles.card}>
        <StatusPill label="Guardian Account" tone="success" />
        <Text style={[styles.cardTitle, { color: theme.text }]}>{user?.fullName ?? 'Guardian'}</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Notification, language, and accessibility preferences apply only to your guardian account.
        </Text>
      </DepthCard>

      <DepthCard style={styles.card} onPress={toggleTheme}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          Appearance: {isDark ? 'Dark mode' : 'Light mode'}
        </Text>
        <Text style={[styles.body, { color: theme.textMuted }]}>
          Tap to switch to {isDark ? 'light' : 'dark'} mode.
        </Text>
      </DepthCard>

      <Pressable
        style={styles.signOutBtn}
        onPress={async () => {
          await logout();
          router.replace('/(auth)/welcome');
        }}
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 17, fontWeight: '700' },
  body: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  signOutBtn: {
    marginTop: 6,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: { fontFamily: fontFamilies.display, color: '#EF4444', fontSize: 14.5, fontWeight: '600' },
});
