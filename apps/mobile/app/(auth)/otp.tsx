import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, fontFamilies, lightTheme, spacing } from '@g-health/design-tokens';
import { validateOtpInput } from '../../src/services/auth-logic';
import { isPreviewOtpEnabled, useAuth } from '../../src/services/auth-context';
import { useTheme } from '../../src/services/theme-context';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;
const DEV_PREVIEW_OTP = '123456';

export default function OtpVerificationScreen() {
  const { pendingPhone, firebaseConfigured, startDevSession, sendPhoneOtp, confirmPhoneOtp } = useAuth();
  const { theme } = useTheme();
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refs = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    if (!pendingPhone) {
      const id = setTimeout(() => router.replace('/(auth)/phone'), 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [pendingPhone]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleDigitChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    setError(null);

    // Handle pasting a full or partial OTP code
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < OTP_LENGTH; i++) {
        next[i] = cleaned[i] ?? '';
      }
      setDigits(next);
      const nextFocus = Math.min(cleaned.length, OTP_LENGTH - 1);
      refs.current[nextFocus]?.focus();
      return;
    }

    const char = cleaned.slice(-1);
    const next = [...digits];
    next[index] = char;
    setDigits(next);
    if (char && index < OTP_LENGTH - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      refs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const code = digits.join('');
    const check = validateOtpInput(code);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // Preview sign-in when Firebase credentials are not configured.
      // Active in dev builds (__DEV__) or when EXPO_PUBLIC_ENABLE_PREVIEW_OTP=true.
      // Disabled automatically once Firebase is configured.
      if (isPreviewOtpEnabled && !firebaseConfigured) {
        if (code !== DEV_PREVIEW_OTP) {
          setError('Incorrect OTP code. Please check and try again.');
          return;
        }
        if (!pendingPhone) {
          router.replace('/(auth)/phone');
          return;
        }
        await startDevSession(pendingPhone);
        router.replace('/(patient)/onboarding');
        return;
      }

      if (!firebaseConfigured) {
        setError('Unable to verify OTP right now. Please try again later.');
        return;
      }

      const verifiedUser = await confirmPhoneOtp(code);
      if (!verifiedUser) {
        setError('Unable to establish authenticated session. Please try again.');
        return;
      }
      if (verifiedUser.onboardingCompleted) {
        router.replace(
          verifiedUser.roles.includes('GUARDIAN') && !verifiedUser.roles.includes('PATIENT')
            ? '/(guardian)/home'
            : '/(patient)/home',
        );
      } else {
        router.replace('/(patient)/onboarding');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending || !pendingPhone) return;
    setError(null);
    if (firebaseConfigured) {
      setResending(true);
      try {
        await sendPhoneOtp(pendingPhone, 'recaptcha-container');
        setDigits(Array(OTP_LENGTH).fill(''));
        setCooldown(RESEND_COOLDOWN_SECONDS);
        refs.current[0]?.focus();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to resend OTP right now.');
      } finally {
        setResending(false);
      }
      return;
    }
    setCooldown(RESEND_COOLDOWN_SECONDS);
  };

  const isComplete = digits.every((d) => d.length === 1);

  return (
    <ScrollView
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={[styles.outer, { backgroundColor: theme.bg }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.shell, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backLink}>
          <Text style={[styles.backLinkText, { color: theme.textMuted }]}>← Change number</Text>
        </Pressable>

        <Text style={[styles.heading, { color: theme.text }]}>Verify your number</Text>
        <Text style={[styles.subheading, { color: theme.textSecondary }]}>
          Enter the 6-digit code sent to{' '}
          <Text style={[styles.phoneHighlight, { color: theme.text }]}>{pendingPhone ?? ''}</Text>
        </Text>

        <View style={styles.otpRow}>
          {digits.map((digit, index) => {
            const isFocused = focusedIndex === index;
            const hasValue = digit.length === 1;
            return (
              <TextInput
                key={index}
                ref={(el) => {
                  refs.current[index] = el;
                }}
                accessibilityLabel={`OTP digit ${index + 1}`}
                keyboardType="number-pad"
                maxLength={index === 0 ? OTP_LENGTH : 1}
                value={digit}
                autoFocus={index === 0}
                onFocus={() => setFocusedIndex(index)}
                onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
                onChangeText={(v) => handleDigitChange(index, v)}
                style={[
                  styles.otpBox,
                  {
                    backgroundColor: hasValue || isFocused ? theme.surface : theme.inputBg,
                    borderColor: error
                      ? lightTheme.danger
                      : isFocused
                        ? brandColors.pulseOrange
                        : theme.border,
                    color: theme.text,
                  },
                ]}
              />
            );
          })}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={loading}
          style={(state) => {
            const { pressed } = state;
            const hovered = Boolean((state as { hovered?: boolean }).hovered);
            return [
              styles.button,
              (!isComplete || loading) && styles.buttonMuted,
              pressed && styles.buttonPressed,
              Platform.OS === 'web'
                ? ({
                    transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease, opacity 180ms ease',
                    transform: pressed ? 'translateY(1px) scale(0.99)' : hovered && isComplete ? 'translateY(-1px)' : 'translateY(0px)',
                    backgroundImage: 'linear-gradient(180deg, #FF7A1A 0%, #FF6B00 100%)',
                    boxShadow: isComplete
                      ? '0 8px 20px rgba(255, 107, 0, 0.18), 0 1px 3px rgba(255, 107, 0, 0.10)'
                      : 'none',
                  } as unknown as object)
                : undefined,
            ];
          }}
          onPress={() => void handleVerify()}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Verify &amp; continue</Text>
          )}
        </Pressable>

        <View style={styles.resendWrap}>
          <Pressable
            disabled={cooldown > 0 || resending}
            onPress={() => void handleResend()}
            style={styles.resendBtn}
          >
            <Text style={[styles.resendText, (cooldown > 0 || resending) && styles.resendDisabled]}>
              {resending
                ? 'Sending code…'
                : cooldown > 0
                  ? `Resend code in ${cooldown}s`
                  : 'Resend code'}
            </Text>
          </Pressable>
        </View>
      </View>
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
    borderColor: '#EAECEF',
    paddingHorizontal: 28,
    paddingVertical: 36,
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.06,
    shadowRadius: 28,
    elevation: 6,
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
    fontSize: 14.5,
    color: '#5F6672',
    marginTop: 6,
    lineHeight: 21,
  },
  phoneHighlight: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 28,
    gap: 10,
    width: '100%',
  },
  otpBox: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    height: 56,
    borderWidth: 1.5,
    borderColor: '#E3E7EE',
    borderRadius: 14,
    backgroundColor: '#FAFBFD',
    textAlign: 'center',
    fontFamily: fontFamilies.display,
    fontSize: 22,
    fontWeight: '700',
    color: brandColors.obsidian,
    paddingHorizontal: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : {}),
  },
  otpBoxFilled: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD2DC',
  },
  otpBoxFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: brandColors.pulseOrange,
  },
  otpBoxError: {
    borderColor: lightTheme.danger,
  },
  error: {
    fontFamily: fontFamilies.sans,
    color: lightTheme.danger,
    fontSize: 13.5,
    marginTop: spacing.md,
    lineHeight: 20,
  },
  button: {
    marginTop: 28,
    minHeight: accessibility.minTouchTarget + 2,
    backgroundColor: brandColors.pulseOrange,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonMuted: {
    opacity: 0.72,
  },
  buttonPressed: {
    backgroundColor: brandColors.pulseOrangeDeep,
  },
  buttonText: {
    fontFamily: fontFamilies.display,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
  resendWrap: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  resendBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  resendText: {
    fontFamily: fontFamilies.display,
    color: brandColors.pulseOrangeDeep,
    fontSize: 14,
    fontWeight: '600',
  },
  resendDisabled: {
    color: '#7B818E',
    fontWeight: '500',
  },
});
