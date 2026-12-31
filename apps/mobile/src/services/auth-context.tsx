import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
} from 'firebase/auth';
import type {
  AccessibilityPreferences,
  AuthUserSummary,
  SupportedLocale,
} from '@g-health/shared-types';
import { mobileApiClient, setUnauthorizedHandler } from './api';
import { createLoggedOutState, type AuthMachineState } from './auth-logic';
import { getFirebaseAuth, isFirebaseConfigured } from './firebase';
import {
  confirmNativePhoneOtp,
  isNativePhoneAuthAvailable,
  sendNativePhoneOtp,
  signOutNativePhoneAuth,
  subscribeNativeAuthState,
} from './native-phone-auth';
import {
  isNativeFcmAvailable,
  registerFcmDeviceToken,
  requestFcmPermission,
  resetFcmRegistrationCache,
  subscribeFcmTokenRefresh,
} from './native-fcm';
import { clearSessionMeta, getOrCreateDeviceId, getSessionMeta, saveSessionMeta } from './secure-storage';

export interface DevProfileData {
  fullName: string;
  dateOfBirth: string;
  preferredLanguage: SupportedLocale;
  timezone: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  accessibilityPreferences: AccessibilityPreferences;
  selectedRole: 'PATIENT' | 'GUARDIAN';
}

interface AuthContextValue extends AuthMachineState {
  firebaseConfigured: boolean;
  isDevPreview: boolean;
  devProfile: DevProfileData | null;
  pendingPhone: string | null;
  setPendingPhone: (phone: string | null) => void;
  startDevSession: (phone: string) => Promise<void>;
  completeDevOnboarding: (data: DevProfileData) => Promise<void>;
  sendPhoneOtp: (e164Phone: string, recaptchaContainerId?: string) => Promise<void>;
  confirmPhoneOtp: (code: string) => Promise<AuthUserSummary | null>;
  refreshSession: (requestedRole?: 'PATIENT' | 'GUARDIAN') => Promise<AuthUserSummary | null>;
  logout: () => Promise<void>;
}

const isProductionEnv =
  process.env.EXPO_PUBLIC_APP_ENV === 'production' ||
  process.env.NODE_ENV === 'production';

// Preview OTP is strictly disallowed in production builds — even if the flag is accidentally set.
export const isPreviewOtpEnabled =
  __DEV__ || (!isProductionEnv && process.env.EXPO_PUBLIC_ENABLE_PREVIEW_OTP === 'true');

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthMachineState>({
    initialized: false,
    isAuthenticated: false,
    user: null,
    error: null,
  });
  const [pendingPhone, setPendingPhone] = useState<string | null>(null);
  const [isDevPreview, setIsDevPreview] = useState(false);
  const [devProfile, setDevProfile] = useState<DevProfileData | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const firebaseConfigured = useMemo(() => {
    try {
      return isFirebaseConfigured() || (Platform.OS !== 'web' && isNativePhoneAuthAvailable());
    } catch {
      return false;
    }
  }, []);

  const clearRecaptcha = useCallback(() => {
    try {
      recaptchaRef.current?.clear();
    } catch {
      // Ignore already-cleared widget errors
    }
    recaptchaRef.current = null;
  }, []);

  const logout = useCallback(async () => {
    try {
      const deviceId = await getOrCreateDeviceId();
      const auth = getFirebaseAuth();
      if (auth?.currentUser) {
        await mobileApiClient.logout(deviceId).catch(() => undefined);
        await signOut(auth);
      } else if (isNativePhoneAuthAvailable()) {
        await mobileApiClient.logout(deviceId).catch(() => undefined);
        await signOutNativePhoneAuth().catch(() => undefined);
      }
    } finally {
      confirmationRef.current = null;
      clearRecaptcha();
      resetFcmRegistrationCache();
      await clearSessionMeta();
      setPendingPhone(null);
      setIsDevPreview(false);
      setDevProfile(null);
      setState(createLoggedOutState());
    }
  }, [clearRecaptcha]);

  const startDevSession = useCallback(
    async (phone: string) => {
      if (!isPreviewOtpEnabled || firebaseConfigured) {
        throw new Error('Development preview sign-in is disabled in this environment.');
      }
      const devUser: AuthUserSummary = {
        id: 'dev-preview-user',
        fullName: '',
        phone,
        email: null,
        status: 'active',
        roles: ['PATIENT'],
        onboardingCompleted: false,
        patientProfileId: 'dev-preview-profile',
      };
      await saveSessionMeta({
        userId: devUser.id,
        role: 'PATIENT',
        onboardingCompleted: false,
      });
      setIsDevPreview(true);
      setDevProfile(null);
      setState({
        initialized: true,
        isAuthenticated: true,
        user: devUser,
        error: null,
      });
    },
    [firebaseConfigured],
  );

  const completeDevOnboarding = useCallback(
    async (data: DevProfileData) => {
      if (!isPreviewOtpEnabled) {
        throw new Error('Development preview onboarding is disabled in this environment.');
      }
      const nextRole = data.selectedRole;
      setDevProfile(data);
      setState((prev) => {
        if (!prev.user) return prev;
        const updatedUser: AuthUserSummary = {
          ...prev.user,
          fullName: data.fullName,
          roles: [nextRole],
          onboardingCompleted: true,
        };
        return { ...prev, user: updatedUser };
      });
      await saveSessionMeta({
        userId: 'dev-preview-user',
        role: nextRole,
        onboardingCompleted: true,
      });
    },
    [],
  );

  const restoreCachedSession = useCallback(async (): Promise<AuthUserSummary | null> => {
    const cached = await getSessionMeta().catch(() => null);
    if (!cached?.userId) return null;
    const restoredUser: AuthUserSummary = {
      id: cached.userId,
      fullName: cached.fullName ?? '',
      phone: cached.phone ?? '',
      email: null,
      status: 'active',
      roles: [cached.role === 'GUARDIAN' ? 'GUARDIAN' : 'PATIENT'],
      onboardingCompleted: cached.onboardingCompleted,
      patientProfileId: null,
    };
    setState({
      initialized: true,
      isAuthenticated: true,
      user: restoredUser,
      error: null,
    });
    return restoredUser;
  }, []);

  const refreshSession = useCallback(
    async (requestedRole?: 'PATIENT' | 'GUARDIAN'): Promise<AuthUserSummary | null> => {
      try {
        const res = await mobileApiClient.createSession(requestedRole);
        await saveSessionMeta({
          userId: res.user.id,
          role: res.user.roles[0] ?? 'PATIENT',
          onboardingCompleted: res.user.onboardingCompleted,
          fullName: res.user.fullName,
          phone: res.user.phone,
        });
        setState({
          initialized: true,
          isAuthenticated: true,
          user: res.user,
          error: null,
        });
        if (Platform.OS !== 'web' && isNativeFcmAvailable()) {
          void (async () => {
            await requestFcmPermission();
            const deviceId = await getOrCreateDeviceId();
            await registerFcmDeviceToken({
              userId: res.user.id,
              deviceId,
              appVersion: '0.1.15',
              registerFn: (body) => mobileApiClient.registerDevice(body),
            });
          })().catch(() => undefined);
        }
        return res.user;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unable to establish session.';
        // Never force logout on transient network errors or Render cold-start timeouts.
        // Explicit HTTP 401 is handled by the unauthorizedHandler callback.
        if (!/API 401\b/.test(message)) {
          const restored = await restoreCachedSession();
          if (restored) {
            return restored;
          }
        }
        setState({
          initialized: true,
          isAuthenticated: false,
          user: null,
          error: message,
        });
        return null;
      }
    },
    [restoreCachedSession],
  );

  const sendPhoneOtp = useCallback(
    async (e164Phone: string, recaptchaContainerId = 'recaptcha-container') => {
      if (Platform.OS !== 'web') {
        await sendNativePhoneOtp(e164Phone);
        setPendingPhone(e164Phone);
        return;
      }
      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error('Firebase Authentication is not configured.');
      }
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, e164Phone, verifier);
      confirmationRef.current = result;
      setPendingPhone(e164Phone);
    },
    [clearRecaptcha],
  );

  const confirmPhoneOtp = useCallback(
    async (code: string): Promise<AuthUserSummary | null> => {
      if (Platform.OS !== 'web') {
        await confirmNativePhoneOtp(code);
        return refreshSession();
      }
      const confirmation = confirmationRef.current;
      if (!confirmation) {
        throw new Error('Verification session expired. Please request a new OTP.');
      }
      await confirmation.confirm(code);
      confirmationRef.current = null;
      clearRecaptcha();
      return refreshSession();
    },
    [clearRecaptcha, refreshSession],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void logout();
    });
    return () => setUnauthorizedHandler(undefined);
  }, [logout]);

  useEffect(() => {
    if (Platform.OS === 'web' || !state.isAuthenticated || !state.user || isDevPreview) {
      return;
    }
    const userId = state.user.id;
    return subscribeFcmTokenRefresh((token) => {
      void getOrCreateDeviceId()
        .then((deviceId) =>
          registerFcmDeviceToken({
            userId,
            deviceId,
            appVersion: '0.1.15',
            tokenOverride: token,
            registerFn: (body) => mobileApiClient.registerDevice(body),
          }),
        )
        .catch(() => undefined);
    });
  }, [state.isAuthenticated, state.user, isDevPreview]);

  useEffect(() => {
    let auth: ReturnType<typeof getFirebaseAuth>;
    try {
      auth = getFirebaseAuth();
    } catch {
      auth = null;
    }
    if (!auth) {
      try {
        if (Platform.OS !== 'web' && isNativePhoneAuthAvailable()) {
          return subscribeNativeAuthState((signedIn) => {
            if (!signedIn) {
              void clearSessionMeta().catch(() => undefined);
              setState(createLoggedOutState());
              return;
            }
            // Show cached session instantly on restart while backend syncs in background.
            void restoreCachedSession().finally(() => {
              void refreshSession();
            });
          });
        }
      } catch {
        // Fall through safely to logged-out state instead of crashing on launch.
      }
      setState(createLoggedOutState());
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        void clearSessionMeta().catch(() => undefined);
        setState(createLoggedOutState());
        return;
      }
      void refreshSession();
    });

    return () => unsubscribe();
  }, [refreshSession, restoreCachedSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      firebaseConfigured,
      isDevPreview,
      devProfile,
      pendingPhone,
      setPendingPhone,
      startDevSession,
      completeDevOnboarding,
      sendPhoneOtp,
      confirmPhoneOtp,
      refreshSession,
      logout,
    }),
    [
      state,
      firebaseConfigured,
      isDevPreview,
      devProfile,
      pendingPhone,
      startDevSession,
      completeDevOnboarding,
      sendPhoneOtp,
      confirmPhoneOtp,
      refreshSession,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
