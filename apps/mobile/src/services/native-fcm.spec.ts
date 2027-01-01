const mockPlatform = { OS: 'android', Version: 36 };
const mockCheck = jest.fn();
const mockRequest = jest.fn();

jest.mock('react-native', () => ({
  Platform: mockPlatform,
  PermissionsAndroid: {
    PERMISSIONS: { POST_NOTIFICATIONS: 'android.permission.POST_NOTIFICATIONS' },
    RESULTS: {
      GRANTED: 'granted',
      DENIED: 'denied',
      NEVER_ASK_AGAIN: 'never_ask_again',
    },
    check: (...args: unknown[]) => mockCheck(...args),
    request: (...args: unknown[]) => mockRequest(...args),
  },
}));

import {
  isDuplicateFcmMessage,
  registerFcmDeviceToken,
  requestAndroidNotificationPermission,
  resetFcmRegistrationCache,
  resolveNotificationTargetRoute,
} from './native-fcm';

describe('native-fcm helpers', () => {
  beforeEach(() => {
    resetFcmRegistrationCache();
    mockPlatform.OS = 'android';
    mockPlatform.Version = 36;
    mockCheck.mockReset();
    mockRequest.mockReset();
  });

  it('requests POST_NOTIFICATIONS on Android 13+ and returns granted', async () => {
    mockCheck.mockResolvedValue(false);
    mockRequest.mockResolvedValue('granted');

    const outcome = await requestAndroidNotificationPermission();
    expect(outcome).toBe('granted');
    expect(mockRequest).toHaveBeenCalledWith('android.permission.POST_NOTIFICATIONS');
  });

  it('returns denied and avoids re-prompting repeatedly after denial', async () => {
    mockCheck.mockResolvedValue(false);
    mockRequest.mockResolvedValue('denied');

    expect(await requestAndroidNotificationPermission()).toBe('denied');
    expect(await requestAndroidNotificationPermission()).toBe('denied');
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it('returns never_ask_again when permanently denied', async () => {
    mockCheck.mockResolvedValue(false);
    mockRequest.mockResolvedValue('never_ask_again');

    expect(await requestAndroidNotificationPermission()).toBe('never_ask_again');
    expect(await requestAndroidNotificationPermission()).toBe('denied');
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it('grants without prompting on Android versions below API 33', async () => {
    mockPlatform.Version = 31;
    expect(await requestAndroidNotificationPermission()).toBe('granted');
    expect(mockCheck).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('routes allowlisted deep links and categories safely while ignoring unsafe links', () => {
    expect(resolveNotificationTargetRoute({ data: { deepLink: '/(patient)/vault' } }, 'PATIENT')).toBe('/(patient)/vault');
    expect(resolveNotificationTargetRoute({ data: { category: 'appointments' } }, 'PATIENT')).toBe('/(patient)/appointments');
    expect(resolveNotificationTargetRoute({ data: { category: 'pharmacy' } }, 'PATIENT')).toBe('/(patient)/medicines');
    expect(resolveNotificationTargetRoute({ data: { category: 'guardian' } }, 'PATIENT')).toBe('/(guardian)/home');
    expect(resolveNotificationTargetRoute({ data: { category: 'jiva' } }, 'PATIENT')).toBe('/(patient)/skydive');
    expect(resolveNotificationTargetRoute({ data: { category: 'account' } }, 'PATIENT')).toBe('/(patient)/help');
    expect(resolveNotificationTargetRoute({ data: { deepLink: 'https://evil.example' } }, 'PATIENT')).toBe('/(patient)/today');
  });

  it('deduplicates simultaneous concurrent registrations with an in-flight guard', async () => {
    let resolveFn: () => void = () => undefined;
    const registerFn = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveFn = resolve;
        }),
    );
    const token = 'fcm-token-value-long-enough-123456';

    const p1 = registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.15',
      registerFn,
      tokenOverride: token,
    });
    const p2 = registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.15',
      registerFn,
      tokenOverride: token,
    });

    resolveFn();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual({ registered: true, skippedDuplicate: false });
    expect(r2).toEqual({ registered: false, skippedDuplicate: true });
    expect(registerFn).toHaveBeenCalledTimes(1);
  });

  it('clears in-flight state on failure so a subsequent retry succeeds', async () => {
    const registerFn = jest
      .fn()
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockResolvedValueOnce({});
    const token = 'fcm-token-value-long-enough-123456';

    await expect(
      registerFcmDeviceToken({
        userId: 'user-a',
        deviceId: 'dev-1',
        appVersion: '0.1.15',
        registerFn,
        tokenOverride: token,
      }),
    ).rejects.toThrow('network timeout');

    const retry = await registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.15',
      registerFn,
      tokenOverride: token,
    });
    expect(retry).toEqual({ registered: true, skippedDuplicate: false });
    expect(registerFn).toHaveBeenCalledTimes(2);
  });

  it('re-registers cleanly after cache reset (simulating app restart or logout/login)', async () => {
    const registerFn = jest.fn().mockResolvedValue({});
    const token = 'fcm-token-value-long-enough-123456';

    await registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.15',
      registerFn,
      tokenOverride: token,
    });
    resetFcmRegistrationCache();
    await registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.15',
      registerFn,
      tokenOverride: token,
    });
    expect(registerFn).toHaveBeenCalledTimes(2);
  });

  it('suppresses duplicate FCM message IDs and routes notification taps safely', () => {
    expect(isDuplicateFcmMessage('msg-1')).toBe(false);
    expect(isDuplicateFcmMessage('msg-1')).toBe(true);
    expect(isDuplicateFcmMessage('msg-2')).toBe(false);
    expect(resolveNotificationTargetRoute({ data: { type: 'care_alert' } }, 'PATIENT')).toBe(
      '/(patient)/today',
    );
    expect(resolveNotificationTargetRoute({ data: { type: 'escalation' } }, 'PATIENT')).toBe(
      '/(guardian)/home',
    );
  });
});
