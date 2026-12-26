import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { skydiveQuerySchema } from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { SkydiveService } from './skydive.service';

@ApiTags('skydive')
@ApiBearerAuth()
@Controller('skydive')
export class SkydiveController {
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
    return this.skydiveService.query(user, parsed.data.prompt, parsed.data.locale);
  }
}
