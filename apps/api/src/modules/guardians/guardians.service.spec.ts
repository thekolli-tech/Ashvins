import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { DatabaseService } from '../database/database.service';
import { GuardiansService } from './guardians.service';

describe('GuardiansService security checks', () => {
  const patientUser: AuthenticatedUser = {
    id: '11111111-1111-4111-8111-111111111111',
    firebaseUid: 'fb-patient',
    fullName: 'Patient One',
    phone: '+919876543210',
    email: null,
    status: 'active',
    roles: ['PATIENT'],
    patientProfileId: '22222222-2222-4222-8222-222222222222',
    onboardingCompleted: true,
  };

  it('forbids creating an invitation before patient onboarding is completed', async () => {
    const service = new GuardiansService({} as DatabaseService, {} as AuditService);
    await expect(
      service.createInvitation(
        { ...patientUser, patientProfileId: null },
        { guardianPhone: '+919876543211', relationship: 'daughter', expiresInHours: 72 },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects self-invitation using the patient own phone number', async () => {
    const service = new GuardiansService({} as DatabaseService, {} as AuditService);
    await expect(
      service.createInvitation(patientUser, {
        guardianPhone: patientUser.phone,
        relationship: 'self',
        expiresInHours: 72,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
