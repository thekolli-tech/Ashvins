import {
  consentPermissionSchema,
  lockScreenSafeNotificationSchema,
  medicineScheduleSchema,
  reminderOccurrenceActionSchema,
  supportedLocaleSchema,
  uuidSchema,
} from './index';

describe('validation schemas', () => {
  it('accepts valid UUIDs and rejects invalid ones', () => {
    expect(uuidSchema.safeParse('11111111-1111-4111-8111-111111111111').success).toBe(true);
    expect(uuidSchema.safeParse('patient-123').success).toBe(false);
  });

  it('supports only en and kn locales at launch', () => {
    expect(supportedLocaleSchema.safeParse('en').success).toBe(true);
    expect(supportedLocaleSchema.safeParse('kn').success).toBe(true);
    expect(supportedLocaleSchema.safeParse('fr').success).toBe(false);
  });

  it('validates medicine schedules in HH:mm format', () => {
    expect(
      medicineScheduleSchema.safeParse({
        frequency: 'daily',
        times: ['08:00', '20:00'],
        days: [1, 2, 3, 4, 5, 6, 7],
      }).success,
    ).toBe(true);

    expect(
      medicineScheduleSchema.safeParse({
        frequency: 'daily',
        times: ['25:00'],
        days: [1],
      }).success,
    ).toBe(false);
  });

  it('validates idempotent reminder actions', () => {
    expect(
      reminderOccurrenceActionSchema.safeParse({
        occurrenceId: '11111111-1111-4111-8111-111111111111',
        idempotencyKey: 'occ-1111-taken-001',
        action: 'taken',
        actionAt: '2026-12-24T06:00:00.000Z',
      }).success,
    ).toBe(true);

    expect(
      reminderOccurrenceActionSchema.safeParse({
        occurrenceId: '11111111-1111-4111-8111-111111111111',
        idempotencyKey: 'short',
        action: 'taken',
        actionAt: '2026-12-24T06:00:00.000Z',
      }).success,
    ).toBe(false);
  });

  it('enforces lock-screen-safe notification text', () => {
    expect(
      lockScreenSafeNotificationSchema.safeParse({
        title: 'G-Health',
        body: 'You have a scheduled reminder. Open G-Health to view the details.',
      }).success,
    ).toBe(true);

    expect(
      lockScreenSafeNotificationSchema.safeParse({
        title: 'G-Health',
        body: 'Time to take Metformin 500mg',
      }).success,
    ).toBe(false);
  });

  it('validates consent permissions', () => {
    expect(consentPermissionSchema.safeParse('VIEW_DOCUMENTS').success).toBe(true);
    expect(consentPermissionSchema.safeParse('ADMIN_OVERRIDE').success).toBe(false);
  });
});
