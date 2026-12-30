import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

const PRIVACY_URL = 'https://jiya-one-api.onrender.com/api/v1/legal/privacy';
const TERMS_URL = 'https://jiya-one-api.onrender.com/api/v1/legal/terms';

export default function NeedHelpScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();

  return (
    <AppShell
      mode="patient"
      activeTab="home"
      title={t.safety.needHelpTitle}
      subtitle="Emergency contact information and reminder reliability guidance."
    >
      <DepthCard style={styles.alertCard}>
        <StatusPill label="Emergency Notice" tone="danger" />
        <Text style={[styles.cardTitle, { color: theme.text }]}>Emergency Services (India)</Text>
        <Text style={[styles.body, { color: theme.text }]}>
          Call 108 or 112 immediately for any urgent or life-threatening medical situation.
        </Text>
        <Text style={[styles.meta, { color: theme.textMuted }]}>{t.safety.emergencyNotice}</Text>
      </DepthCard>

      <DepthCard style={styles.card}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Reminder Reliability Notice</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>{t.reminders.forceStopNotice}</Text>
      </DepthCard>

      <DepthCard style={styles.card}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Privacy &amp; Legal</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Review how JIYA ONE protects your data, manages consent, and handles AI assistance.
        </Text>
        <View style={styles.linkRow}>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL)}>
            <Text style={styles.linkText}>Privacy Policy</Text>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_URL)}>
            <Text style={styles.linkText}>Terms of Service</Text>
          </Pressable>
        </View>
      </DepthCard>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  alertCard: { gap: 8, borderColor: 'rgba(239, 68, 68, 0.35)' },
  card: { gap: 6 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 18, fontWeight: '700' },
  body: { fontFamily: fontFamilies.sans, fontSize: 14.5, lineHeight: 22 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 12.5, lineHeight: 18 },
  linkRow: { flexDirection: 'row', gap: 18, marginTop: 6 },
  linkText: { fontFamily: fontFamilies.display, fontSize: 14, fontWeight: '600', color: brandColors.pulseOrangeDeep },
});
