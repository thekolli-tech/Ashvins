import { GHealthApiClient } from '@g-health/api-client';
import { getFirebaseAuth } from './firebase';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:3000/api/v1';

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: (() => void) | undefined) {
  unauthorizedHandler = handler;
}

export const mobileApiClient = new GHealthApiClient({
  baseUrl: apiBaseUrl,
  getAccessToken: async () => {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) return null;
    // Automatically refreshes if near expiration
    return user.getIdToken();
  },
  onUnauthorized: () => {
    unauthorizedHandler?.();
  },
});
