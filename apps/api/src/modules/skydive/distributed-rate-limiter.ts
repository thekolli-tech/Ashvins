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
