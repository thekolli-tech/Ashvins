import { GHealthApiClient } from './index';

describe('GHealthApiClient', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('returns parsed JSON from GET /health', async () => {
    const payload = {
      status: 'ok' as const,
      service: 'g-health-api',
      version: '0.1.0',
      environment: 'development' as const,
      timestamp: '2026-12-24T06:00:00.000Z',
    };
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => payload,
    } as Response);

    const client = new GHealthApiClient({ baseUrl: 'http://localhost:3000/api/v1/' });
    const result = await client.getHealth();

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/health',
      expect.any(Object),
    );
    expect(result).toEqual(payload);
  });

  it('throws a descriptive error when the API responds with non-2xx', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
      text: async () => 'Database unreachable',
    } as Response);

    const client = new GHealthApiClient({ baseUrl: 'http://localhost:3000/api/v1' });
    await expect(client.getHealth()).rejects.toThrow('API 503: Database unreachable');
  });

  it('propagates network failures when API is offline', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('fetch failed'));

    const client = new GHealthApiClient({ baseUrl: 'http://localhost:3000/api/v1' });
    await expect(client.getHealth()).rejects.toThrow('fetch failed');
  });
});
