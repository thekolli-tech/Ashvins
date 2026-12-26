import { BadRequestException, Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { completeOnboardingSchema, createDailyCheckinSchema, updateProfileSchema } from '@g-health/validation';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users/me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated user profile' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user);
  }

  @Patch()
  @ApiOperation({ summary: 'Update authenticated user profile preferences' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProfileSchema))
    body: {
      fullName?: string;
      email?: string | null;
      preferredLanguage?: 'en' | 'kn';
      timezone?: string;
      accessibilityPreferences?: {
        largeText?: boolean;
        highContrast?: boolean;
        voiceHints?: boolean;
      };
    },
  ) {
    return this.usersService.updateProfile(user, body);
  }

  @Get('onboarding')
  @ApiOperation({ summary: 'Get patient onboarding status' })
  getOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getOnboardingStatus(user);
  }

  @Post('onboarding/complete')
  @ApiOperation({ summary: 'Complete or resume patient onboarding' })
  completeOnboarding(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(completeOnboardingSchema))
    body: {
      fullName: string;
      dateOfBirth: string;
      preferredLanguage: 'en' | 'kn';
      timezone: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      emergencyContactRelationship?: string;
      accessibilityPreferences?: {
        largeText?: boolean;
        highContrast?: boolean;
        voiceHints?: boolean;
      };
    },
  ) {
    return this.usersService.completeOnboarding(user, body);
  }

  @Post('checkins')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Record a patient daily check-in (audited)' })
  recordCheckin(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = createDailyCheckinSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.usersService.recordDailyCheckin(user, parsed.data);
  }
}
