import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSessionSchema } from '@g-health/validation';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AuthService } from './auth.service';
import type { AuthenticatedUser, FirebaseVerifiedIdentity } from './auth.types';
import { AllowUnregistered, CurrentFirebaseIdentity, CurrentUser } from './decorators';

const logoutBodySchema = z.object({ deviceId: z.string().max(128).optional() }).strict().optional();

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('session')
  @AllowUnregistered()
  @ApiOperation({ summary: 'Verify Firebase ID token and establish/register backend user session' })
  createSession(
    @CurrentFirebaseIdentity() identity: FirebaseVerifiedIdentity,
    @Body(new ZodValidationPipe(createSessionSchema))
    body: { requestedRole?: 'PATIENT' | 'GUARDIAN' } | undefined,
  ) {
    return this.authService.createOrRefreshSession(identity, body?.requestedRole);
  }

  @Post('logout')
  @ApiOperation({ summary: 'Record backend logout and optionally revoke current device push token' })
  logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(logoutBodySchema)) body: { deviceId?: string } | undefined,
  ) {
    return this.authService.logout(user, body?.deviceId);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the currently authenticated user summary' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.toSummary(user);
  }
}
