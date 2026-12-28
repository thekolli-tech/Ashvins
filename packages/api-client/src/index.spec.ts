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

  it('attaches Bearer token and triggers onUnauthorized on 401', async () => {
    const onUnauthorized = jest.fn();
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: async () => 'Expired token',
    } as Response);

    const client = new GHealthApiClient({
      baseUrl: 'http://localhost:3000/api/v1',
      getAccessToken: async () => 'test-firebase-id-token',
      onUnauthorized,
    });
    await expect(client.getAuthMe()).rejects.toThrow('API 401: Expired token');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    const [, init] = (globalThis.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer test-firebase-id-token');
  });

  it('aborts hung requests after timeoutMs', async () => {
    globalThis.fetch = jest.fn().mockImplementation((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      }),
    );

    const client = new GHealthApiClient({
      baseUrl: 'http://localhost:3000/api/v1',
      timeoutMs: 25,
    });
    await expect(client.getHealth()).rejects.toThrow('API timeout after 25ms');
  });

  it('calls private R2 upload-url, complete, and delete endpoints', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    } as Response);
    const client = new GHealthApiClient({ baseUrl: 'http://localhost:3000/api/v1' });
    await client.getHealthDocumentUploadUrl('doc-1');
    await client.completeHealthDocumentUpload('doc-1');
    await client.deleteHealthDocument('doc-1');

    const calls = (globalThis.fetch as jest.Mock).mock.calls;
    expect(calls[0]?.[0]).toBe('http://localhost:3000/api/v1/health-documents/doc-1/upload-url');
    expect(calls[0]?.[1]?.method).toBe('POST');
    expect(calls[1]?.[0]).toBe('http://localhost:3000/api/v1/health-documents/doc-1/complete');
    expect(calls[1]?.[1]?.method).toBe('POST');
    expect(calls[2]?.[0]).toBe('http://localhost:3000/api/v1/health-documents/doc-1');
    expect(calls[2]?.[1]?.method).toBe('DELETE');
  });
});
