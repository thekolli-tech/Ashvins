import { evaluatePermissionStatus, MISSED_REMINDER_NOTE } from './guardian-care.service';

describe('GuardianCareService permission helpers', () => {
  const now = new Date('2026-12-26T10:00:00Z');

  it('authorizes only active, unexpired matching consent grants', () => {
    expect(
      evaluatePermissionStatus(
        [{ permission: 'VIEW_MEDICINES', status: 'active', expiresAt: null }],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('authorized');

    expect(
      evaluatePermissionStatus(
        [
          {
            permission: 'VIEW_MEDICINES',
            status: 'active',
            expiresAt: new Date('2026-12-26T09:00:00Z'),
          },
        ],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('not_shared');

    expect(
      evaluatePermissionStatus(
        [{ permission: 'VIEW_MEDICINES', status: 'revoked', expiresAt: null }],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('not_shared');

    expect(
      evaluatePermissionStatus(
        [{ permission: 'VIEW_APPOINTMENTS', status: 'active', expiresAt: null }],
        'VIEW_MEDICINES',
        now,
      ),
    ).toBe('not_shared');
  });

  it('states clearly that a missed reminder is not proof medication was not taken', () => {
    expect(MISSED_REMINDER_NOTE).toMatch(/not proof that medication was not taken/i);
  });
});
