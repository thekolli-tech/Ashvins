import { ConflictException, ForbiddenException } from '@nestjs/common';
import {
  assertValidProviderTransition,
  validateVerificationDocumentMeta,
} from './provider-lifecycle';

describe('M7 provider lifecycle & verification document security', () => {
  it('blocks providers from self-approving or self-suspending', () => {
    expect(() =>
      assertValidProviderTransition({ from: 'SUBMITTED', to: 'VERIFIED', isAdmin: false }),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertValidProviderTransition({ from: 'SUBMITTED', to: 'REJECTED', isAdmin: false, rejectionReason: 'nope!' }),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertValidProviderTransition({ from: 'VERIFIED', to: 'SUSPENDED', isAdmin: false }),
    ).toThrow(ForbiddenException);
  });

  it('enforces valid lifecycle transitions and mandatory rejection reason', () => {
    expect(() =>
      assertValidProviderTransition({ from: 'DRAFT', to: 'SUBMITTED', isAdmin: false }),
    ).not.toThrow();
    expect(() =>
      assertValidProviderTransition({ from: 'SUBMITTED', to: 'UNDER_REVIEW', isAdmin: true }),
    ).not.toThrow();
    expect(() =>
      assertValidProviderTransition({ from: 'UNDER_REVIEW', to: 'VERIFIED', isAdmin: true }),
    ).not.toThrow();
    expect(() =>
      assertValidProviderTransition({ from: 'UNDER_REVIEW', to: 'REJECTED', isAdmin: true, rejectionReason: 'no' }),
    ).toThrow(ConflictException);
    expect(() =>
      assertValidProviderTransition({
        from: 'UNDER_REVIEW',
        to: 'REJECTED',
        isAdmin: true,
        rejectionReason: 'Licence document expired.',
      }),
    ).not.toThrow();
    expect(() =>
      assertValidProviderTransition({ from: 'REJECTED', to: 'SUBMITTED', isAdmin: false }),
    ).not.toThrow();
    expect(() =>
      assertValidProviderTransition({ from: 'DRAFT', to: 'VERIFIED', isAdmin: true }),
    ).toThrow(ConflictException);
  });

  it('validates verification document MIME, size, and blocks executables', () => {
    expect(
      validateVerificationDocumentMeta({
        mimeType: 'application/pdf',
        fileSize: 1024,
        filename: 'licence.pdf',
      }),
    ).toEqual({ ok: true });
    expect(
      validateVerificationDocumentMeta({
        mimeType: 'application/octet-stream',
        fileSize: 1024,
        filename: 'malware.exe',
      }).ok,
    ).toBe(false);
    expect(
      validateVerificationDocumentMeta({
        mimeType: 'application/pdf',
        fileSize: 25 * 1024 * 1024,
        filename: 'huge.pdf',
      }).ok,
    ).toBe(false);
  });
});
