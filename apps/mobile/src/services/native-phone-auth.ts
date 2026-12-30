import { Platform } from 'react-native';

export interface NativeConfirmationResult {
  confirm: (verificationCode: string) => Promise<{
    user?: { getIdToken: (forceRefresh?: boolean) => Promise<string> };
  } | null>;
}

export interface NativeFirebaseAuthInstance {
  signInWithPhoneNumber: (phoneNumber: string) => Promise<NativeConfirmationResult>;
  signOut: () => Promise<void>;
  currentUser: { getIdToken: (forceRefresh?: boolean) => Promise<string> } | null;
  onAuthStateChanged?: (
    listener: (user: { getIdToken: (forceRefresh?: boolean) => Promise<string> } | null) => void,
  ) => () => void;
}

export type NativeAuthLoader = () => NativeFirebaseAuthInstance | null;

let activeConfirmation: NativeConfirmationResult | null = null;
let sendInFlight = false;
let customLoader: NativeAuthLoader | null = null;

/** Test hook to inject a fake native auth module without touching globals. */
export function setNativeAuthLoaderForTests(loader: NativeAuthLoader | null): void {
  customLoader = loader;
}

export function resetNativePhoneAuthState(): void {
  activeConfirmation = null;
  sendInFlight = false;
}

function resolveNativeAuth(): NativeFirebaseAuthInstance | null {
  if (customLoader) return customLoader();
  if (Platform.OS === 'web') return null;

  try {
    // Loaded lazily so web bundles and CI builds without google-services.json stay green.
    const mod = require('@react-native-firebase/auth') as {
      default?: () => NativeFirebaseAuthInstance;
    };
    return typeof mod?.default === 'function' ? mod.default() : null;
  } catch {
    return null;
  }
}

export function isNativePhoneAuthAvailable(): boolean {
  return Platform.OS !== 'web' && resolveNativeAuth() !== null;
}

export async function sendNativePhoneOtp(e164Phone: string): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('Native phone auth is only available on Android/iOS.');
  }
  if (sendInFlight) {
    throw new Error('An OTP request is already in progress. Please wait.');
  }
  const auth = resolveNativeAuth();
  if (!auth) {
    throw new Error(
      'Native Android SMS verification requires google-services.json and @react-native-firebase/auth linked in the Android build.',
    );
  }

  sendInFlight = true;
  try {
    activeConfirmation = await auth.signInWithPhoneNumber(e164Phone);
  } finally {
    sendInFlight = false;
  }
}

export async function confirmNativePhoneOtp(code: string): Promise<string> {
  if (!activeConfirmation) {
    throw new Error('Verification session expired. Please request a new OTP.');
  }
  const confirmation = activeConfirmation;
  const credential = await confirmation.confirm(code);
  activeConfirmation = null;

  const token = await credential?.user?.getIdToken(true);
  if (token) return token;

  const auth = resolveNativeAuth();
  const fallbackToken = await auth?.currentUser?.getIdToken(true);
  if (!fallbackToken) {
    throw new Error('Unable to retrieve Firebase ID token after OTP confirmation.');
  }
  return fallbackToken;
}

export async function getNativeIdToken(forceRefresh = false): Promise<string | null> {
  const auth = resolveNativeAuth();
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken(forceRefresh);
}

export async function signOutNativePhoneAuth(): Promise<void> {
  activeConfirmation = null;
  sendInFlight = false;
  const auth = resolveNativeAuth();
  if (auth?.currentUser) {
    await auth.signOut();
  }
}

export function subscribeNativeAuthState(
  listener: (signedIn: boolean) => void,
): () => void {
  const auth = resolveNativeAuth();
  if (!auth) {
    listener(false);
    return () => undefined;
  }
  if (typeof auth.onAuthStateChanged === 'function') {
    return auth.onAuthStateChanged((user) => {
      listener(Boolean(user));
    });
  }
  listener(Boolean(auth.currentUser));
  return () => undefined;
}
