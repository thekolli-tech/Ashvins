import { e164PhoneSchema, indianLocalPhoneSchema, otpCodeSchema } from '@g-health/validation';
import type { AuthUserSummary } from '@g-health/shared-types';

export type AuthNavigationTarget =
  | '/(auth)/welcome'
  | '/(patient)/onboarding'
  | '/(patient)/home'
  | '/(guardian)/home';

export interface AuthMachineState {
  initialized: boolean;
  isAuthenticated: boolean;
  user: AuthUserSummary | null;
  error: string | null;
}

export function normalizePhoneToE164(countryCode: string, localNumber: string): string {
  const digits = localNumber.replace(/\D/g, '');
  const code = countryCode.startsWith('+') ? countryCode : `+${countryCode}`;
  return `${code}${digits}`;
}

export function validatePhoneInput(
  countryCode: string,
  localNumber: string,
): { valid: true; e164: string } | { valid: false; error: string } {
  const digits = localNumber.replace(/\D/g, '');
  if (countryCode === '+91') {
    const localCheck = indianLocalPhoneSchema.safeParse(digits);
    if (!localCheck.success) {
      return { valid: false, error: localCheck.error.issues[0]?.message ?? 'Invalid phone number' };
    }
  }
  const e164 = normalizePhoneToE164(countryCode, digits);
  const fullCheck = e164PhoneSchema.safeParse(e164);
  if (!fullCheck.success) {
    return { valid: false, error: fullCheck.error.issues[0]?.message ?? 'Invalid phone number' };
  }
  return { valid: true, e164 };
}

export function validateOtpInput(
  code: string,
): { valid: true; otp: string } | { valid: false; error: string } {
  const result = otpCodeSchema.safeParse(code);
  if (!result.success) {
    return { valid: false, error: result.error.issues[0]?.message ?? 'Enter the 6-digit OTP' };
  }
  return { valid: true, otp: result.data };
}

export function resolveAuthDestination(state: AuthMachineState): AuthNavigationTarget | null {
  if (!state.initialized) return null;
  if (!state.isAuthenticated || !state.user) return '/(auth)/welcome';
  if (state.user.roles.includes('GUARDIAN') && !state.user.roles.includes('PATIENT')) {
    return '/(guardian)/home';
  }
  if (!state.user.onboardingCompleted) {
    return '/(patient)/onboarding';
  }
  return '/(patient)/home';
}

export function createLoggedOutState(): AuthMachineState {
  return {
    initialized: true,
    isAuthenticated: false,
    user: null,
    error: null,
  };
}
