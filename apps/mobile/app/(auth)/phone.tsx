import { createElement, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, fontFamilies, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { validatePhoneInput } from '../../src/services/auth-logic';
import { useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';

interface CountryOption {
  name: string;
  code: string;
  flag: string;
}

const COUNTRY_OPTIONS: CountryOption[] = [
  { name: 'India', code: '+91', flag: '🇮🇳' },
  { name: 'United Arab Emirates', code: '+971', flag: '🇦🇪' },
  { name: 'Singapore', code: '+65', flag: '🇸🇬' },
  { name: 'United Kingdom', code: '+44', flag: '🇬🇧' },
  { name: 'United States', code: '+1', flag: '🇺🇸' },
  { name: 'Australia', code: '+61', flag: '🇦🇺' },
  { name: 'Malaysia', code: '+60', flag: '🇲🇾' },
  { name: 'Canada', code: '+1', flag: '🇨🇦' },
  { name: 'Germany', code: '+49', flag: '🇩🇪' },
  { name: 'Saudi Arabia', code: '+966', flag: '🇸🇦' },
];

export default function PhoneNumberScreen() {
  const { firebaseConfigured, sendPhoneOtp, setPendingPhone } = useAuth();
  const { theme } = useTheme();
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(COUNTRY_OPTIONS[0]!);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [localNumber, setLocalNumber] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = COUNTRY_OPTIONS.filter(
    (c) =>
      c.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      c.code.includes(search.trim()),
  );

  const handleContinue = async () => {
    const check = validatePhoneInput(selectedCountry.code, localNumber);
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setError(null);
    if (firebaseConfigured && Platform.OS === 'web') {
      setSending(true);
      try {
        await sendPhoneOtp(check.e164, 'recaptcha-container');
        router.push('/(auth)/otp');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to send OTP right now.');
      } finally {
        setSending(false);
      }
      return;
    }
    setPendingPhone(check.e164);
    router.push('/(auth)/otp');
  };

  return (
    <ScrollView
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={[styles.outer, { backgroundColor: theme.bg }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.shell, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backLink}>
          <Text style={[styles.backLinkText, { color: theme.textMuted }]}>← Back</Text>
        </Pressable>

        <Text style={[styles.heading, { color: theme.text }]}>Enter your mobile number</Text>
        <Text style={[styles.subheading, { color: theme.textSecondary }]}>
          We will send a 6-digit verification code to verify your number.
        </Text>

        <Text style={[styles.label, { color: theme.text }]}>Mobile number</Text>
        <View
          style={[
            styles.inputRow,
            { backgroundColor: theme.inputBg, borderColor: error ? lightTheme.danger : theme.border },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select country code"
            style={[styles.countryTrigger, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              setSearch('');
              setDropdownOpen(true);
            }}
          >
            <Text style={styles.flag}>{selectedCountry.flag}</Text>
            <Text style={[styles.codeText, { color: theme.text }]}>{selectedCountry.code}</Text>
            <Text style={[styles.chevron, { color: theme.textMuted }]}>▾</Text>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <TextInput
            accessibilityLabel="Mobile number"
            keyboardType="phone-pad"
            placeholder="98765 43210"
            placeholderTextColor={theme.textMuted}
            maxLength={15}
            value={localNumber}
            onChangeText={(text) => {
              setLocalNumber(text);
              if (error) setError(null);
            }}
            style={[styles.input, { color: theme.text }]}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={sending}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          onPress={() => void handleContinue()}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Continue</Text>
          )}
        </Pressable>
        {Platform.OS === 'web' ? createElement('div', { id: 'recaptcha-container' }) : null}
      </View>

      {/* Country Code Dropdown Modal */}
      <Modal
        visible={dropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setDropdownOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select country code</Text>
              <Pressable onPress={() => setDropdownOpen(false)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>

            <TextInput
              placeholder="Search country or code (e.g. India, +91)"
              placeholderTextColor="#9CA3AF"
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
            />

            <FlatList
              data={filtered}
              keyExtractor={(item) => `${item.name}-${item.code}`}
              style={styles.list}
              renderItem={({ item }) => {
                const isSelected =
                  item.name === selectedCountry.name && item.code === selectedCountry.code;
                return (
                  <Pressable
                    style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                    onPress={() => {
                      setSelectedCountry(item);
                      setDropdownOpen(false);
                      setError(null);
                    }}
                  >
                    <Text style={styles.optionFlag}>{item.flag}</Text>
                    <Text style={styles.optionName}>{item.name}</Text>
                    <Text style={[styles.optionCode, isSelected && styles.optionCodeSelected]}>
                      {item.code}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  outer: {
    flexGrow: 1,
    backgroundColor: '#F6F7F9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xl,
  },
  shell: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#E6E9EF',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.06,
    shadowRadius: 28,
    elevation: 4,
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginBottom: spacing.md,
  },
  backLinkText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
    color: lightTheme.textSecondary,
  },
  heading: {
    fontFamily: fontFamilies.display,
    fontSize: 26,
    fontWeight: '700',
    color: brandColors.obsidian,
    letterSpacing: -0.5,
  },
  subheading: {
    fontFamily: fontFamilies.sans,
    fontSize: 14,
    color: lightTheme.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 21,
  },
  label: {
    fontFamily: fontFamilies.display,
    fontSize: 13,
    fontWeight: '600',
    color: brandColors.obsidian,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#DFE3EA',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    minHeight: accessibility.minTouchTarget + 4,
    paddingHorizontal: 6,
  },
  inputRowError: {
    borderColor: lightTheme.danger,
  },
  countryTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F6F7F9',
  },
  flag: { fontSize: 18 },
  codeText: {
    fontFamily: fontFamilies.display,
    fontSize: 15,
    fontWeight: '700',
    color: brandColors.obsidian,
  },
  chevron: {
    fontSize: 12,
    color: lightTheme.textSecondary,
  },
  divider: {
    width: 1,
    height: 26,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 10,
  },
  input: {
    flex: 1,
    fontFamily: fontFamilies.sans,
    fontSize: 17,
    fontWeight: '500',
    color: brandColors.obsidian,
    paddingVertical: spacing.sm,
    paddingRight: spacing.sm,
  },
  error: {
    fontFamily: fontFamilies.sans,
    color: lightTheme.danger,
    fontSize: 13,
    marginTop: spacing.sm,
  },
  button: {
    marginTop: spacing.xl,
    minHeight: accessibility.minTouchTarget + 2,
    backgroundColor: brandColors.pulseOrange,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: brandColors.pulseOrange,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 3,
  },
  buttonPressed: {
    backgroundColor: brandColors.pulseOrangeDeep,
  },
  buttonText: {
    fontFamily: fontFamilies.display,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: 460,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontFamily: fontFamilies.display,
    fontSize: typography.fontSize.bodyLarge,
    fontWeight: '700',
    color: brandColors.obsidian,
  },
  closeText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
    color: brandColors.pulseOrangeDeep,
  },
  searchInput: {
    fontFamily: fontFamilies.sans,
    borderWidth: 1,
    borderColor: '#DFE3EA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: brandColors.obsidian,
    marginBottom: spacing.sm,
  },
  list: {
    maxHeight: 310,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 10,
  },
  optionRowSelected: {
    backgroundColor: '#FFF3E8',
  },
  optionFlag: { fontSize: 18 },
  optionName: {
    flex: 1,
    fontFamily: fontFamilies.sans,
    fontSize: 15,
    color: brandColors.obsidian,
  },
  optionCode: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '700',
    color: lightTheme.textSecondary,
  },
  optionCodeSelected: {
    color: brandColors.pulseOrangeDeep,
  },
});
