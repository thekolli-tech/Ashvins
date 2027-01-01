import {
  DistributedRateLimiter,
  RedisRestAtomicCounterStore,
  type AtomicCounterStore,
} from './distributed-rate-limiter';

function makeInMemoryAtomicStore() {
  const entries = new Map<string, { count: number; expiresAt: number }>();
  let nowMs = 1_000_000;

  const store: AtomicCounterStore = {
    async incrementWithTtl(key: string, windowMs: number) {
      const existing = entries.get(key);
      if (!existing || existing.expiresAt <= nowMs) {
        const next = { count: 1, expiresAt: nowMs + windowMs };
        entries.set(key, next);
        return { count: 1, ttlMs: windowMs };
      }
      existing.count += 1;
      return { count: existing.count, ttlMs: existing.expiresAt - nowMs };
    },
  };

  return {
    store,
    advanceMs: (ms: number) => {
      nowMs += ms;
    },
  };
}

describe('DistributedRateLimiter', () => {
  it('enforces the 20 req/min limit atomically under concurrent bursts', async () => {
    const { store } = makeInMemoryAtomicStore();
    const limiter = new DistributedRateLimiter(store, 20, 60_000);

    const results = await Promise.all(
      Array.from({ length: 25 }, () => limiter.consume('user-1')),
    );
    const allowedCount = results.filter((r) => r.allowed).length;
    const blockedCount = results.filter((r) => !r.allowed && r.reason === 'rate_limit_exceeded').length;

    expect(allowedCount).toBe(20);
    expect(blockedCount).toBe(5);
  });

  it('isolates quotas per user and resets after window expiry', async () => {
    const { store, advanceMs } = makeInMemoryAtomicStore();
    const limiter = new DistributedRateLimiter(store, 2, 60_000);

    expect((await limiter.consume('user-a')).allowed).toBe(true);
    expect((await limiter.consume('user-a')).allowed).toBe(true);
    expect((await limiter.consume('user-a')).allowed).toBe(false);
    expect((await limiter.consume('user-b')).allowed).toBe(true);

    advanceMs(60_001);
    expect((await limiter.consume('user-a')).allowed).toBe(true);
  });

  it('fails closed when Redis/store is unavailable instead of weakening limits', async () => {
    const failingStore: AtomicCounterStore = {
      incrementWithTtl: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    };
    const limiter = new DistributedRateLimiter(failingStore, 20, 60_000);

    const res = await limiter.consume('user-1');
    expect(res).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
      reason: 'store_unavailable',
    });
  });

  it('RedisRestAtomicCounterStore calls atomic /multi-exec INCR+PEXPIRE+PTTL', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ result: 3 }, { result: 0 }, { result: 42_000 }],
    }) as unknown as typeof fetch;

    const store = new RedisRestAtomicCounterStore(
      'https://example-redis.upstash.io/',
      'test-token',
      fetchMock,
    );
    const out = await store.incrementWithTtl('jiva:rl:u1', 60_000);
    expect(out).toEqual({ count: 3, ttlMs: 42_000 });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example-redis.upstash.io/multi-exec',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
