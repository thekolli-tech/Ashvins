import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { sql } from '@g-health/database';
import type { ApiHealthResponse, AppEnvironment } from '@g-health/shared-types';
import { Public } from '../modules/auth/decorators';
import { DatabaseService } from '../modules/database/database.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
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
      } catch {
        dbStatus = 'unreachable';
      }
    }

    const firebaseConfigured = Boolean(
      process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY,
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
}
