jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import { Platform } from 'react-native';
import {
  confirmNativePhoneOtp,
  getNativeIdToken,
  resetNativePhoneAuthState,
  sendNativePhoneOtp,
  setNativeAuthLoaderForTests,
  signOutNativePhoneAuth,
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
});
