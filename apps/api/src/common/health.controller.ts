import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { sql } from '@g-health/database';
import type { ApiHealthResponse, AppEnvironment } from '@g-health/shared-types';
import { Public } from '../modules/auth/decorators';
import { DatabaseService } from '../modules/database/database.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly dbService?: DatabaseService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Service liveness health check (public)' })
  getHealth(): ApiHealthResponse {
    const rawEnv = process.env.APP_ENV;
    const environment: AppEnvironment =
      rawEnv === 'staging' || rawEnv === 'production' ? rawEnv : 'development';

    return {
      status: 'ok',
      service: 'g-health-api',
      version: '0.1.0',
      environment,
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Service readiness check with live DB ping (no secrets exposed)' })
  async getReadiness() {
    const dbConfigured = Boolean(process.env.DATABASE_URL);
    let dbStatus: 'connected' | 'unreachable' | 'missing' = dbConfigured ? 'unreachable' : 'missing';

    if (dbConfigured && this.dbService) {
      try {
        await this.dbService.getClient().execute(sql`SELECT 1`);
        dbStatus = 'connected';
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : 'UnknownError';
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : undefined;
        // Privacy-safe log: never logs DATABASE_URL, host, username, or password.
        const isRoleError =
          err instanceof Error && /restricted NOBYPASSRLS/i.test(err.message);
        this.logger.warn(
          `Readiness DB check failed (name=${name}${code ? `, code=${code}` : ''}, roleRejected=${isRoleError})`,
        );
        dbStatus = 'unreachable';
      }
    }

    const firebaseConfigured = Boolean(
      process.env.FIREBASE_PROJECT_ID &&
        ((process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
          process.env.GOOGLE_APPLICATION_CREDENTIALS),
    );
    const r2Configured = Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET_NAME,
    );
    const openaiConfigured = Boolean(process.env.OPENAI_API_KEY);

    return {
      status: dbStatus === 'connected' ? 'ready' : 'degraded',
      timestamp: new Date().toISOString(),
      dependencies: {
        database: dbStatus,
        firebase: firebaseConfigured ? 'configured' : 'missing',
        r2Storage: r2Configured ? 'configured' : 'missing',
        jivaOpenAi: openaiConfigured ? 'configured' : 'missing',
      },
    };
  }

  @Public()
  @Get('metrics')
  @ApiOperation({ summary: 'Privacy-safe operational metrics for uptime/monitoring (no PHI or secrets)' })
  getMetrics() {
    const redisConfigured = Boolean(
      process.env.UPSTASH_REDIS_REST_URL?.trim() && process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
    );
    const escalationCronConfigured = Boolean(process.env.ESCALATION_CRON_SECRET?.trim());
    const sentryConfigured = Boolean(process.env.SENTRY_DSN?.trim());
    return {
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      memoryRssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
      nodeVersion: process.version,
      rateLimiterMode: redisConfigured ? 'redis_distributed' : 'in_memory_single_instance',
      escalationCronConfigured,
      sentryConfigured,
    };
  }
}
