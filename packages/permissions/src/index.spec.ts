import { hasActiveConsent, isStaffRole, type ActiveConsentGrant } from './index';

describe('permissions helpers', () => {
  const baseGrant: ActiveConsentGrant = {
    patientId: '11111111-1111-4111-8111-111111111111',
    granteeUserId: '22222222-2222-4222-8222-222222222222',
    permission: 'VIEW_DOCUMENTS',
    resourceType: 'health_document',
    resourceId: '33333333-3333-4333-8333-333333333333',
    status: 'active',
    expiresAt: null,
  };

  it('identifies staff roles correctly', () => {
    expect(isStaffRole('ADMIN')).toBe(true);
    expect(isStaffRole('SUPPORT_AGENT')).toBe(true);
    expect(isStaffRole('PATIENT')).toBe(false);
    expect(isStaffRole('GUARDIAN')).toBe(false);
    expect(isStaffRole('PHARMACIST')).toBe(false);
  });

  it('allows access when an active matching consent grant exists', () => {
    expect(
      hasActiveConsent([baseGrant], {
        patientId: baseGrant.patientId,
        granteeUserId: baseGrant.granteeUserId,
        permission: 'VIEW_DOCUMENTS',
        resourceType: 'health_document',
        resourceId: baseGrant.resourceId,
      }),
    ).toBe(true);
  });

  it('denies access when no grant exists (no implicit guardian access)', () => {
    expect(
      hasActiveConsent([], {
        patientId: baseGrant.patientId,
        granteeUserId: baseGrant.granteeUserId,
        permission: 'VIEW_DOCUMENTS',
        resourceType: 'health_document',
        resourceId: baseGrant.resourceId,
      }),
    ).toBe(false);
  });

  it('denies access when grant is revoked or expired', () => {
    const revoked: ActiveConsentGrant = { ...baseGrant, status: 'revoked' };
    const expired: ActiveConsentGrant = {
      ...baseGrant,
      expiresAt: new Date('2020-01-01T00:00:00Z'),
    };
    const now = new Date('2026-12-24T00:00:00Z');

    expect(
      hasActiveConsent([revoked], {
        patientId: baseGrant.patientId,
        granteeUserId: baseGrant.granteeUserId,
        permission: 'VIEW_DOCUMENTS',
        resourceType: 'health_document',
        resourceId: baseGrant.resourceId,
        now,
      }),
    ).toBe(false);

    expect(
      hasActiveConsent([expired], {
        patientId: baseGrant.patientId,
        granteeUserId: baseGrant.granteeUserId,
        permission: 'VIEW_DOCUMENTS',
        resourceType: 'health_document',
        resourceId: baseGrant.resourceId,
        now,
      }),
    ).toBe(false);
  });

  it('denies access for a different resourceId when grant is resource-scoped', () => {
    expect(
      hasActiveConsent([baseGrant], {
        patientId: baseGrant.patientId,
        granteeUserId: baseGrant.granteeUserId,
        permission: 'VIEW_DOCUMENTS',
        resourceType: 'health_document',
        resourceId: '44444444-4444-4444-8444-444444444444',
      }),
    ).toBe(false);
  });
});
