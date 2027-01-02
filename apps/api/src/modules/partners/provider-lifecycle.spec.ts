import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  assertValidProviderTransition,
  hasExpiredMandatoryLicense,
  isLicenseExpired,
  isLicenseExpiringSoon,
  isProviderPubliclyDiscoverable,
  validateVerificationDocumentMeta,
} from './provider-lifecycle';

describe('M7/M8 Provider License Verification Lifecycle', () => {
  it('only exposes APPROVED/VERIFIED providers in public search', () => {
    expect(isProviderPubliclyDiscoverable('APPROVED')).toBe(true);
    expect(isProviderPubliclyDiscoverable('VERIFIED')).toBe(true);
    expect(isProviderPubliclyDiscoverable('DRAFT')).toBe(false);
    expect(isProviderPubliclyDiscoverable('SUBMITTED')).toBe(false);
    expect(isProviderPubliclyDiscoverable('UNDER_REVIEW')).toBe(false);
    expect(isProviderPubliclyDiscoverable('ADDITIONAL_INFORMATION_REQUIRED')).toBe(false);
    expect(isProviderPubliclyDiscoverable('REJECTED')).toBe(false);
    expect(isProviderPubliclyDiscoverable('SUSPENDED')).toBe(false);
    expect(isProviderPubliclyDiscoverable('EXPIRED')).toBe(false);
  });

  it('blocks ordinary ADMIN and non-admin providers from approving, rejecting, or suspending', () => {
    expect(() =>
      assertValidProviderTransition({
        from: 'SUBMITTED',
        to: 'APPROVED',
        isSuperAdmin: false,
        isAdmin: true,
      }),
    ).toThrow(ForbiddenException);

    expect(() =>
      assertValidProviderTransition({
        from: 'SUBMITTED',
        to: 'REJECTED',
        isSuperAdmin: false,
        isAdmin: true,
        rejectionReason: 'Missing drug license',
      }),
    ).toThrow(ForbiddenException);

    expect(() =>
      assertValidProviderTransition({
        from: 'APPROVED',
        to: 'SUSPENDED',
        isSuperAdmin: false,
        isAdmin: true,
      }),
    ).toThrow(ForbiddenException);
  });

  it('allows SUPER_ADMIN full review workflow and enforces mandatory reasons', () => {
    expect(() =>
      assertValidProviderTransition({
        from: 'SUBMITTED',
        to: 'UNDER_REVIEW',
        isSuperAdmin: true,
      }),
    ).not.toThrow();

    expect(() =>
      assertValidProviderTransition({
        from: 'UNDER_REVIEW',
        to: 'APPROVED',
        isSuperAdmin: true,
      }),
    ).not.toThrow();

    expect(() =>
      assertValidProviderTransition({
        from: 'UNDER_REVIEW',
        to: 'REJECTED',
        isSuperAdmin: true,
        rejectionReason: 'no',
      }),
    ).toThrow(ConflictException);

    expect(() =>
      assertValidProviderTransition({
        from: 'UNDER_REVIEW',
        to: 'ADDITIONAL_INFORMATION_REQUIRED',
        isSuperAdmin: true,
        additionalInfoNote: '',
      }),
    ).toThrow(ConflictException);

    expect(() =>
      assertValidProviderTransition({
        from: 'ADDITIONAL_INFORMATION_REQUIRED',
        to: 'SUBMITTED',
        isSuperAdmin: false,
      }),
    ).not.toThrow();
  });

  it('detects expired and expiring-soon mandatory licenses accurately', () => {
    const now = new Date('2027-01-15T12:00:00Z');
    expect(isLicenseExpired('2027-01-10', now)).toBe(true);
    expect(isLicenseExpired('2027-02-01', now)).toBe(false);
    expect(isLicenseExpiringSoon('2027-01-25', 30, now)).toBe(true);
    expect(isLicenseExpiringSoon('2027-06-01', 30, now)).toBe(false);

    expect(
      hasExpiredMandatoryLicense([{ isMandatory: true, expiryDate: '2027-01-10' }], now),
    ).toBe(true);
    expect(
      hasExpiredMandatoryLicense([{ isMandatory: false, expiryDate: '2027-01-10' }], now),
    ).toBe(false);
  });

  it('rejects executable files and oversized verification documents', () => {
    expect(
      validateVerificationDocumentMeta({
        mimeType: 'application/pdf',
        fileSize: 1024,
        filename: 'payload.exe',
      }).ok,
    ).toBe(false);

    expect(
      validateVerificationDocumentMeta({
        mimeType: 'application/pdf',
        fileSize: 25 * 1024 * 1024,
        filename: 'big.pdf',
      }).ok,
    ).toBe(false);

    expect(
      validateVerificationDocumentMeta({
        mimeType: 'application/pdf',
        fileSize: 2048,
        filename: 'drug-license.pdf',
      }).ok,
    ).toBe(true);
  });
});
