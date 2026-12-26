import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createConsentGrantSchema, revokeConsentSchema } from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { ConsentService } from './consent.service';

@ApiTags('consent')
@ApiBearerAuth()
@Controller('consent')
export class ConsentController {
  constructor(private readonly consentService: ConsentService) {}

  @Get()
  @ApiOperation({ summary: 'List consent grants visible to the authenticated user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.consentService.list(user);
  }

  @Post()
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Grant purpose- and resource-specific consent (audited)' })
  grant(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = createConsentGrantSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.consentService.grant(user, parsed.data);
  }

  @Post(':id/revoke')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Revoke a consent grant immediately (audited)' })
  revoke(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = revokeConsentSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({ message: 'Validation failed' });
    }
    return this.consentService.revoke(user, id, parsed.data?.reason);
  }
}
