jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import { Platform } from 'react-native';
import {
  confirmNativePhoneOtp,
  getNativeIdToken,
  resetNativePhoneAuthState,
  sendNativePhoneOtp,
  setNativeAuthLoaderForTests,
  signOutNativePhoneAuth,
  subscribeNativeAuthState,
} from './native-phone-auth';

describe('native-phone-auth adapter', () => {
  beforeEach(() => {
    (Platform as { OS: string }).OS = 'android';
    resetNativePhoneAuthState();
    setNativeAuthLoaderForTests(null);
  });

  afterAll(() => {
    setNativeAuthLoaderForTests(null);
  });

  it('rejects native phone OTP calls on web', async () => {
    (Platform as { OS: string }).OS = 'web';
    await expect(sendNativePhoneOtp('+919876543210')).rejects.toThrow(/only available on Android\/iOS/);
  });

  it('fails closed with a clear message when native Firebase module is not linked', async () => {
    setNativeAuthLoaderForTests(() => null);
    await expect(sendNativePhoneOtp('+919876543210')).rejects.toThrow(/google-services\.json/);
  });

  it('rejects OTP confirmation when no verification session is active', async () => {
    await expect(confirmNativePhoneOtp('123456')).rejects.toThrow(/expired/i);
  });

  it('prevents duplicate concurrent OTP send requests', async () => {
    let resolveSend!: () => void;
    setNativeAuthLoaderForTests(() => ({
      signInWithPhoneNumber: () =>
        new Promise((resolve) => {
          resolveSend = () =>
            resolve({ confirm: async () => ({ user: { getIdToken: async () => 'tok' } }) });
        }),
      signOut: async () => undefined,
      currentUser: null,
    }));

    const first = sendNativePhoneOtp('+919876543210');
    await expect(sendNativePhoneOtp('+919876543210')).rejects.toThrow(/already in progress/i);
    resolveSend();
    await first;
  });

  it('completes send -> confirm -> ID token -> signOut lifecycle', async () => {
    const signOut = jest.fn().mockResolvedValue(undefined);
    setNativeAuthLoaderForTests(() => ({
      signInWithPhoneNumber: jest.fn().mockResolvedValue({
        confirm: jest.fn().mockResolvedValue({
          user: { getIdToken: jest.fn().mockResolvedValue('native-fb-id-token') },
        }),
      }),
      signOut,
      currentUser: { getIdToken: jest.fn().mockResolvedValue('native-fb-id-token') },
    }));

    await sendNativePhoneOtp('+919876543210');
    await expect(confirmNativePhoneOtp('123456')).resolves.toBe('native-fb-id-token');
    await expect(getNativeIdToken()).resolves.toBe('native-fb-id-token');
    await signOutNativePhoneAuth();
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('subscribes to native auth state changes for session persistence', () => {
    const unsubscribe = jest.fn();
    type Listener = (user: { getIdToken: (forceRefresh?: boolean) => Promise<string> } | null) => void;
    const listeners: Listener[] = [];
    setNativeAuthLoaderForTests(() => ({
      signInWithPhoneNumber: jest.fn(),
      signOut: jest.fn(),
      currentUser: null,
      onAuthStateChanged: (listener) => {
        listeners.push(listener);
        return unsubscribe;
      },
    }));

    const seen: boolean[] = [];
    const stop = subscribeNativeAuthState((signedIn) => seen.push(signedIn));
    listeners[0]?.({ getIdToken: async () => 'tok' });
    listeners[0]?.(null);
    stop();

    expect(seen).toEqual([true, false]);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
