import { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { resolveAuthDestination } from '../src/services/auth-logic';
import { useAuth } from '../src/services/auth-context';

export default function AuthLoadingScreen() {
  const t = getMessages('en');
  const auth = useAuth();

  useEffect(() => {
    const target = resolveAuthDestination(auth);
    if (target) {
      router.replace(target);
    }
  }, [auth]);

  return (
    <View style={styles.container}>
      <Image
        source={require('../assets/jiya-one-icon-transparent.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>{t.brand.name}</Text>
      <Text style={styles.tagline}>{t.brand.tagline}</Text>
      <ActivityIndicator size="large" color={brandColors.pulseOrange} style={styles.spinner} />
      <Text style={styles.status}>Checking your account…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: lightTheme.surface,
    padding: spacing.lg,
  },
  logo: { width: 96, height: 96, marginBottom: spacing.md },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian },
  tagline: {
    fontSize: typography.fontSize.bodyLarge,
    color: brandColors.pulseOrange,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
  spinner: { marginTop: spacing.xl },
  status: { fontSize: typography.fontSize.body, color: lightTheme.textSecondary, marginTop: spacing.md },
});
