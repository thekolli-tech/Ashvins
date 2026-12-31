jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import {
  isDuplicateFcmMessage,
  registerFcmDeviceToken,
  resetFcmRegistrationCache,
  resolveNotificationTargetRoute,
} from './native-fcm';

describe('native-fcm helpers', () => {
  beforeEach(() => {
    resetFcmRegistrationCache();
  });

  it('deduplicates repeated FCM registration for the same user, device, and token', async () => {
    const registerFn = jest.fn().mockResolvedValue({});
    const token = 'fcm-token-value-long-enough-123456';

    const first = await registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.13',
      registerFn,
      tokenOverride: token,
    });
    expect(first).toEqual({ registered: true, skippedDuplicate: false });
    expect(registerFn).toHaveBeenCalledTimes(1);

    const second = await registerFcmDeviceToken({
      userId: 'user-a',
      deviceId: 'dev-1',
      appVersion: '0.1.13',
      registerFn,
      tokenOverride: token,
    });
    expect(second).toEqual({ registered: false, skippedDuplicate: true });
    expect(registerFn).toHaveBeenCalledTimes(1);

    // Switching user on the same device must register under the new user
    const third = await registerFcmDeviceToken({
      userId: 'user-b',
      deviceId: 'dev-1',
      appVersion: '0.1.13',
      registerFn,
      tokenOverride: token,
    });
    expect(third).toEqual({ registered: true, skippedDuplicate: false });
    expect(registerFn).toHaveBeenCalledTimes(2);
  });

  it('suppresses duplicate FCM message IDs', () => {
    expect(isDuplicateFcmMessage('msg-1')).toBe(false);
    expect(isDuplicateFcmMessage('msg-1')).toBe(true);
    expect(isDuplicateFcmMessage('msg-2')).toBe(false);
    expect(isDuplicateFcmMessage(undefined)).toBe(false);
  });

  it('routes notification taps safely based on alert type and role', () => {
    expect(resolveNotificationTargetRoute({ data: { type: 'care_alert' } }, 'PATIENT')).toBe(
      '/(patient)/today',
    );
    expect(resolveNotificationTargetRoute({ data: { type: 'care_alert' } }, 'GUARDIAN')).toBe(
      '/(guardian)/home',
    );
    expect(resolveNotificationTargetRoute({ data: { type: 'escalation' } }, 'PATIENT')).toBe(
      '/(guardian)/home',
    );
  });
});
