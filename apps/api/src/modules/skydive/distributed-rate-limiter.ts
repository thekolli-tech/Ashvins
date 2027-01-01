export const JIVA_DISTRIBUTED_MAX_REQUESTS = 20;
export const JIVA_DISTRIBUTED_WINDOW_MS = 60_000;

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  reason?: 'rate_limit_exceeded' | 'store_unavailable';
}

/**
 * Minimal Redis-compatible atomic fixed-window interface.
 * Implement with ioredis/node-redis using an atomic Lua script:
 *   local count = redis.call('INCR', KEYS[1])
 *   if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
 *   local pttl = redis.call('PTTL', KEYS[1])
 *   return { count, pttl }
 */
export interface AtomicCounterStore {
  incrementWithTtl: (key: string, windowMs: number) => Promise<{ count: number; ttlMs: number }>;
}

/**
 * Fail-closed distributed per-user rate limiter for Jiva AI.
 * - Preserves the 20 requests / 60 seconds limit atomically across API instances.
 * - Never weakens or bypasses rate limiting when Redis is unavailable (fails closed).
 * - Emergency safety classification MUST remain upstream/accessible independently of LLM quota.
 */
export class DistributedRateLimiter {
  constructor(
    private readonly store: AtomicCounterStore,
    private readonly maxRequests = JIVA_DISTRIBUTED_MAX_REQUESTS,
    private readonly windowMs = JIVA_DISTRIBUTED_WINDOW_MS,
  ) {}

  async consume(userId: string): Promise<RateLimitDecision> {
    const key = `jiva:rl:${userId}`;
    try {
      const { count, ttlMs } = await this.store.incrementWithTtl(key, this.windowMs);
      const effectiveTtlMs = ttlMs > 0 ? ttlMs : this.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil(effectiveTtlMs / 1000));

      if (count > this.maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
          reason: 'rate_limit_exceeded',
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - count),
        retryAfterSeconds: 0,
      };
    } catch {
      // Fail closed: never disable rate limits if the distributed store errors or times out.
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(this.windowMs / 1000)),
        reason: 'store_unavailable',
      };
    }
  }
}

/**
 * Dependency-free Upstash-compatible Redis REST atomic counter store.
 * Executes INCR + PEXPIRE (only on NX) + PTTL inside an atomic /multi-exec transaction.
 * Activated only when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set.
 */
export class RedisRestAtomicCounterStore implements AtomicCounterStore {
  constructor(
    private readonly restUrl: string,
    private readonly restToken: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async incrementWithTtl(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
    const baseUrl = this.restUrl.replace(/\/+$/, '');
    const res = await this.fetchFn(`${baseUrl}/multi-exec`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['PEXPIRE', key, String(windowMs), 'NX'],
        ['PTTL', key],
      ]),
    });

    if (!res.ok) {
      throw new Error(`Redis REST error: HTTP ${res.status}`);
    }

    const payload = (await res.json()) as Array<{ result?: number; error?: string }>;
    if (!Array.isArray(payload) || payload.length < 3 || payload.some((entry) => Boolean(entry?.error))) {
      throw new Error('Redis REST multi-exec transaction returned an error entry.');
    }
    const count = Number(payload[0]?.result);
    const ttlMs = Number(payload[2]?.result);
    if (!Number.isFinite(count) || count <= 0) {
      throw new Error('Redis REST returned invalid INCR result.');
    }
    return { count, ttlMs: Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : windowMs };
  }
}
