import {
  createLoggedOutState,
  normalizePhoneToE164,
  resolveAuthDestination,
  validateOtpInput,
  validatePhoneInput,
} from './auth-logic';

describe('mobile auth logic', () => {
  it('validates Indian mobile numbers and normalizes to E.164', () => {
    expect(validatePhoneInput('+91', '9876543210')).toEqual({
      valid: true,
      e164: '+919876543210',
    });
    expect(validatePhoneInput('+91', '12345').valid).toBe(false);
    expect(validatePhoneInput('+91', '5123456789').valid).toBe(false);
    expect(normalizePhoneToE164('91', '98765 43210')).toBe('+919876543210');
  });

  it('validates 6-digit OTP inputs', () => {
    expect(validateOtpInput('123456')).toEqual({ valid: true, otp: '123456' });
    expect(validateOtpInput('12345').valid).toBe(false);
    expect(validateOtpInput('12ab56').valid).toBe(false);
  });

  it('routes uninitialized, logged-out, onboarding, patient, and guardian states correctly', () => {
    expect(
      resolveAuthDestination({
        initialized: false,
        isAuthenticated: false,
        user: null,
        error: null,
      }),
    ).toBeNull();

    expect(resolveAuthDestination(createLoggedOutState())).toBe('/(auth)/welcome');

    expect(
      resolveAuthDestination({
        initialized: true,
        isAuthenticated: true,
        user: {
          id: 'u1',
          fullName: 'New User',
          phone: '+919876543210',
          email: null,
          status: 'active',
          roles: ['PATIENT'],
          onboardingCompleted: false,
          patientProfileId: null,
        },
        error: null,
      }),
    ).toBe('/(patient)/onboarding');

    expect(
      resolveAuthDestination({
        initialized: true,
        isAuthenticated: true,
        user: {
          id: 'u2',
          fullName: 'Example Senior',
          phone: '+919876543210',
          email: null,
          status: 'active',
          roles: ['PATIENT'],
          onboardingCompleted: true,
          patientProfileId: 'p1',
        },
        error: null,
      }),
    ).toBe('/(patient)/home');

    expect(
      resolveAuthDestination({
        initialized: true,
        isAuthenticated: true,
        user: {
          id: 'u3',
          fullName: 'Example Guardian',
          phone: '+919876543211',
          email: null,
          status: 'active',
          roles: ['GUARDIAN'],
          onboardingCompleted: false,
          patientProfileId: null,
        },
        error: null,
      }),
    ).toBe('/(guardian)/home');
  });

  it('clears user state on logout', () => {
    const loggedOut = createLoggedOutState();
    expect(loggedOut.initialized).toBe(true);
    expect(loggedOut.isAuthenticated).toBe(false);
    expect(loggedOut.user).toBeNull();
    expect(loggedOut.error).toBeNull();
  });
});
