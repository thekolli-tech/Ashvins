import { StyleSheet, Text } from 'react-native';
import { fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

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
    </AppShell>
  );
}

const styles = StyleSheet.create({
  alertCard: { gap: 8, borderColor: 'rgba(239, 68, 68, 0.35)' },
  card: { gap: 6 },
  cardTitle: { fontFamily: fontFamilies.display, fontSize: 18, fontWeight: '700' },
  body: { fontFamily: fontFamilies.sans, fontSize: 14.5, lineHeight: 22 },
  meta: { fontFamily: fontFamilies.sans, fontSize: 12.5, lineHeight: 18 },
});
