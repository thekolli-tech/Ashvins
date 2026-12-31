import {
  BadRequestException,
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { skydiveQuerySchema } from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { classifySkydiveSafety, SkydiveService } from './skydive.service';

export const JIVA_RATE_LIMIT_MAX_REQUESTS = 20;
export const JIVA_RATE_LIMIT_WINDOW_MS = 60_000;

export class PerUserSlidingWindowLimiter {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests = JIVA_RATE_LIMIT_MAX_REQUESTS,
    private readonly windowMs = JIVA_RATE_LIMIT_WINDOW_MS,
  ) {}

  consume(userId: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const cutoff = now - this.windowMs;
    const recent = (this.buckets.get(userId) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.buckets.set(userId, recent);
      return { allowed: false, retryAfterSeconds };
    }
    recent.push(now);
    this.buckets.set(userId, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

@ApiTags('skydive')
@ApiBearerAuth()
@Controller('skydive')
export class SkydiveController {
  private readonly limiter = new PerUserSlidingWindowLimiter();

  constructor(private readonly skydiveService: SkydiveService) {}

  @Post('query')
  @ApiOperation({ summary: 'Query Skydive safely against authorized patient records' })
  query(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = skydiveQuerySchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    // Urgent emergency safety classification MUST NEVER be blocked by LLM quota exhaustion.
    if (classifySkydiveSafety(parsed.data.prompt) === 'urgent_symptom_escalation') {
      return this.skydiveService.query(user, parsed.data.prompt, parsed.data.locale);
    }
    const quota = this.limiter.consume(user.id);
    if (!quota.allowed) {
      throw new HttpException(
        {
          message: `Too many Jiva requests. Please wait ${quota.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: quota.retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return this.skydiveService.query(user, parsed.data.prompt, parsed.data.locale);
  }
}
