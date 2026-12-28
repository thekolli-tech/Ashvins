import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiHealthResponse, AppEnvironment } from '@g-health/shared-types';
import { Public } from '../modules/auth/decorators';

@ApiTags('health')
@Controller('health')
export class HealthController {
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
  @ApiOperation({ summary: 'Service readiness summary (no secrets exposed)' })
  getReadiness() {
    const dbConfigured = Boolean(process.env.DATABASE_URL);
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
      status: dbConfigured ? 'ready' : 'degraded',
      timestamp: new Date().toISOString(),
      dependencies: {
        database: dbConfigured ? 'configured' : 'missing',
        firebase: firebaseConfigured ? 'configured' : 'missing',
        r2Storage: r2Configured ? 'configured' : 'missing',
        jivaOpenAi: openaiConfigured ? 'configured' : 'missing',
      },
    };
  }
}
