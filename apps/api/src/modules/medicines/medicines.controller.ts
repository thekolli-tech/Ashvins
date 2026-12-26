import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createMedicinePlanSchema,
  createRefillRequestSchema,
  reminderOccurrenceActionSchema,
} from '@g-health/validation';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { MedicinesService } from './medicines.service';

@ApiTags('medicines')
@ApiBearerAuth()
@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Get()
  @ApiOperation({ summary: 'List medicine plans accessible to the current user (RLS-enforced)' })
  listPlans(@CurrentUser() user: AuthenticatedUser) {
    return this.medicinesService.listPlans(user);
  }

  @Post()
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Create a medicine plan and lock-screen-safe reminder alert' })
  createPlan(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = createMedicinePlanSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.medicinesService.createPlan(user, parsed.data);
  }

  @Post('occurrences/action')
  @ApiOperation({ summary: 'Record Taken, Skipped, or Later action idempotently' })
  recordAction(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = reminderOccurrenceActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.medicinesService.recordOccurrenceAction(user, parsed.data);
  }

  @Get('refills')
  @ApiOperation({ summary: 'List patient refill requests (RLS-enforced)' })
  listRefills(@CurrentUser() user: AuthenticatedUser) {
    return this.medicinesService.listMyRefillRequests(user);
  }

  @Post('refills')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Request a refill for an existing medicine plan' })
  createRefill(@CurrentUser() user: AuthenticatedUser, @Body() rawBody: unknown) {
    const parsed = createRefillRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.medicinesService.createRefillRequest(user, parsed.data);
  }
}
