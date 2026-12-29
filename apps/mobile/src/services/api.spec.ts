jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));
jest.mock('@g-health/api-client', () => ({ GHealthApiClient: jest.fn() }), { virtual: true });
jest.mock('./firebase', () => ({ getFirebaseAuth: () => null }));
jest.mock('./native-phone-auth', () => ({ getNativeIdToken: jest.fn().mockResolvedValue(null) }));

import { resolveApiBaseUrl } from './api';

describe('resolveApiBaseUrl', () => {
  it('uses explicit EXPO_PUBLIC_API_BASE_URL and strips trailing slashes', () => {
    expect(
      resolveApiBaseUrl({
        envUrl: 'https://api.jiyaone.example/api/v1///',
        appEnv: 'production',
        platform: 'android',
      }),
    ).toBe('https://api.jiyaone.example/api/v1');
  });

  it('never falls back to localhost in production builds when env URL is missing', () => {
    expect(
      resolveApiBaseUrl({ envUrl: '', appEnv: 'production', platform: 'web' }),
    ).toBe('');
    expect(
      resolveApiBaseUrl({ envUrl: '', appEnv: 'production', platform: 'android' }),
    ).toBe('');
  });

  it('provides platform-aware local defaults in development', () => {
    expect(
      resolveApiBaseUrl({ envUrl: '', appEnv: 'development', platform: 'web' }),
    ).toBe('http://localhost:3000/api/v1');
    expect(
      resolveApiBaseUrl({ envUrl: '', appEnv: 'development', platform: 'android' }),
    ).toBe('http://10.0.2.2:3000/api/v1');
  });
});
