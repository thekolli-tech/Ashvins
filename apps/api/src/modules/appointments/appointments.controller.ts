import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createAppointmentSchema } from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { AppointmentsService } from './appointments.service';

@ApiTags('appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  @ApiOperation({ summary: 'List appointments accessible to the current user (RLS-enforced)' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.appointmentsService.list(user);
  }

  @Post()
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Create an appointment and schedule a lock-screen-safe reminder' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = createAppointmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.appointmentsService.create(user, parsed.data);
  }

  @Patch(':id/cancel')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Cancel an appointment' })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointmentsService.cancel(user, id);
  }
}
