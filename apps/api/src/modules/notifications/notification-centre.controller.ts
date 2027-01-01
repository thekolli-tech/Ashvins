import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators';
import { NotificationCentreService } from './notification-centre.service';
import { NOTIFICATION_CATEGORIES } from './notification-outbox.service';

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const uuidSchema = z.string().uuid();
const hhmmOrNullSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM in 24-hour format.')
  .nullable();

const updatePreferencesSchema = z
  .object({
    appointmentsEnabled: z.boolean().optional(),
    guardianEnabled: z.boolean().optional(),
    pharmacyEnabled: z.boolean().optional(),
    vaultEnabled: z.boolean().optional(),
    jivaEnabled: z.boolean().optional(),
    accountEnabled: z.boolean().optional(),
    careAlertsEnabled: z.boolean().optional(),
    pushEnabled: z.boolean().optional(),
    inAppEnabled: z.boolean().optional(),
    quietHoursStart: hhmmOrNullSchema.optional(),
    quietHoursEnd: hhmmOrNullSchema.optional(),
    timezone: z.string().min(1).max(64).optional(),
  })
  .strict();

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationCentreController {
  constructor(private readonly centreService: NotificationCentreService) {}

  @Get()
  @ApiOperation({ summary: 'List authenticated user notifications (newest-first, paginated)' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() rawQuery: Record<string, unknown>) {
    const parsed = listQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid query parameters',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.centreService.list(user, parsed.data);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count for authenticated user' })
  unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.centreService.getUnreadCount(user);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get notification category and quiet-hours preferences' })
  getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.centreService.getPreferences(user);
  }

  @Put('preferences')
  @ApiOperation({ summary: 'Update notification category and quiet-hours preferences' })
  updatePreferences(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = updatePreferencesSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.centreService.updatePreferences(user, parsed.data);
  }

  @Post('read-all')
  @HttpCode(200)
  @ApiOperation({ summary: 'Mark all unread notifications as read for authenticated user' })
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.centreService.markAllRead(user);
  }

  @Post(':id/read')
  @HttpCode(200)
  @ApiOperation({ summary: 'Mark a single notification as read (owner-only)' })
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    if (!uuidSchema.safeParse(id).success) {
      throw new BadRequestException('Invalid notification ID.');
    }
    return this.centreService.markRead(user, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete (archive) a notification (owner-only)' })
  archive(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    if (!uuidSchema.safeParse(id).success) {
      throw new BadRequestException('Invalid notification ID.');
    }
    return this.centreService.archive(user, id);
  }
}
