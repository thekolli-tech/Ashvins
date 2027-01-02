import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  createCareNoteSchema,
  createGuardianInvitationSchema,
  respondGuardianInvitationSchema,
} from '@g-health/validation';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser, Roles } from '../auth/decorators';
import { GuardianCareService } from './guardian-care.service';
import { GuardiansService } from './guardians.service';

@ApiTags('guardians')
@ApiBearerAuth()
@Controller('guardians')
export class GuardiansController {
  constructor(
    private readonly guardiansService: GuardiansService,
    private readonly guardianCareService: GuardianCareService,
  ) {}

  @Post('invitations')
  @Roles('PATIENT')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create a patient-controlled guardian invitation by phone number' })
  createInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createGuardianInvitationSchema))
    body: { guardianPhone: string; relationship: string; expiresInHours: number },
  ) {
    return this.guardiansService.createInvitation(user, body);
  }

  @Get('invitations')
  @ApiOperation({ summary: 'List pending guardian invitations visible to the current user' })
  listInvitations(@CurrentUser() user: AuthenticatedUser) {
    return this.guardiansService.listInvitations(user);
  }

  @Post('invitations/accept')
  @ApiOperation({ summary: 'Accept a guardian invitation (does not grant automatic record access)' })
  acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(respondGuardianInvitationSchema))
    body: { invitationId: string },
  ) {
    return this.guardiansService.acceptInvitation(user, body.invitationId);
  }

  @Post('invitations/reject')
  @ApiOperation({ summary: 'Reject a pending guardian invitation' })
  rejectInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(respondGuardianInvitationSchema))
    body: { invitationId: string },
  ) {
    return this.guardiansService.rejectInvitation(user, body.invitationId);
  }

  @Get('relationships')
  @ApiOperation({ summary: 'List guardian relationships for the current patient or guardian' })
  listRelationships(@CurrentUser() user: AuthenticatedUser) {
    return this.guardiansService.listRelationships(user);
  }

  @Delete('relationships/:id')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Revoke a guardian relationship' })
  revokeRelationship(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.guardiansService.revokeRelationship(user, id);
  }

  @Get('patients/:patientId/overview')
  @ApiOperation({ summary: 'Get permission-scoped care overview for a linked patient' })
  getPatientOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('patientId', ParseUUIDPipe) patientId: string,
  ) {
    return this.guardianCareService.getPatientOverview(user, patientId);
  }

  @Get('patients/:patientId/notes')
  @ApiOperation({ summary: 'List authorized care notes for a patient' })
  listCareNotes(
    @CurrentUser() user: AuthenticatedUser,
    @Param('patientId', ParseUUIDPipe) patientId: string,
  ) {
    return this.guardianCareService.listNotes(user, patientId);
  }

  @Post('patients/:patientId/notes')
  @ApiOperation({ summary: 'Add a guardian-entered or patient-entered care note (audited)' })
  createCareNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Body() rawBody: unknown,
  ) {
    const parsed = createCareNoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return this.guardianCareService.createNote(user, patientId, parsed.data);
  }

  @Get('patients/:patientId/checkins')
  @ApiOperation({ summary: 'List authorized daily check-ins for a patient' })
  listCheckins(
    @CurrentUser() user: AuthenticatedUser,
    @Param('patientId', ParseUUIDPipe) patientId: string,
  ) {
    return this.guardianCareService.listCheckins(user, patientId);
  }

  @Delete('patients/:patientId/medicines/:medicinePlanId')
  @ApiOperation({
    summary: 'Delete a patient medicine reminder (requires active link + MANAGE_REMINDERS consent)',
  })
  deletePatientMedicine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Param('medicinePlanId', ParseUUIDPipe) medicinePlanId: string,
  ) {
    return this.guardianCareService.deletePatientMedicineReminder(user, patientId, medicinePlanId);
  }
}
