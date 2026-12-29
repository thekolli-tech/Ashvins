import { Platform } from 'react-native';
import { GHealthApiClient } from '@g-health/api-client';
import { getFirebaseAuth } from './firebase';
import { getNativeIdToken } from './native-phone-auth';

export function resolveApiBaseUrl(params?: {
  envUrl?: string;
  appEnv?: string;
  platform?: string;
}): string {
  const configured = (params?.envUrl ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const appEnv = params?.appEnv ?? process.env.EXPO_PUBLIC_APP_ENV ?? 'development';
  // Never fall back silently to localhost in production builds.
  if (appEnv === 'production') {
    return '';
  }

  const os = params?.platform ?? Platform.OS;
  return os === 'web'
    ? 'http://localhost:3000/api/v1'
    : 'http://10.0.2.2:3000/api/v1';
}

const apiBaseUrl = resolveApiBaseUrl();

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: (() => void) | undefined) {
  unauthorizedHandler = handler;
}

export const mobileApiClient = new GHealthApiClient({
  baseUrl: apiBaseUrl,
  getAccessToken: async () => {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (user) {
      // Automatically refreshes if near expiration
      return user.getIdToken();
    }
    if (Platform.OS !== 'web') {
      return getNativeIdToken(false);
    }
    return null;
  },
  onUnauthorized: () => {
    unauthorizedHandler?.();
  },
});
