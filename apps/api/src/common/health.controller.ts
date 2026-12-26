import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ApiHealthResponse, AppEnvironment } from '@g-health/shared-types';
import { Public } from '../modules/auth/decorators';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Service health check (public)' })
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
}
