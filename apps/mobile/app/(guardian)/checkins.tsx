import { StyleSheet, Text } from 'react-native';
import { fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';

export default function GuardianCheckinsScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();

  return (
    <AppShell
      mode="guardian"
      activeTab="checkins"
      title={t.guardian.checkins}
      subtitle="Daily well-being check-ins shared with your permission."
    >
      <DepthCard style={styles.card}>
        <StatusPill label="Permission Required" tone="accent" />
        <Text style={[styles.body, { color: theme.text }]}>
          Daily check-ins and missed-reminder status are shown only when the patient grants VIEW_CARE_STATUS consent.
        </Text>
      </DepthCard>
      <DepthCard style={styles.card}>
        <Text style={[styles.note, { color: theme.textSecondary }]}>{t.guardian.missedReminderNotice}</Text>
      </DepthCard>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  body: { fontFamily: fontFamilies.sans, fontSize: 14.5, lineHeight: 21 },
  note: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 20 },
});
