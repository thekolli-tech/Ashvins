import {
  buildLockScreenSafeReminder,
  createOccurrenceIdempotencyKey,
  enqueueOfflineReminderAction,
} from './reminder-engine';

describe('Android reminder engine helpers', () => {
  it('always builds lock-screen-safe generic notifications without medical details', () => {
    const record = buildLockScreenSafeReminder({
      occurrenceId: 'occ-1',
      alertId: 'alert-1',
      scheduledAtIso: '2026-12-26T02:30:00.000Z',
      timezone: 'Asia/Kolkata',
      idempotencyKey: 'occ-1-taken',
    });

    expect(record.notificationTitle).toBe('G-Health');
    expect(record.notificationBody).toBe(
      'You have a scheduled reminder. Open G-Health to view the details.',
    );
    expect(record.synced).toBe(false);
  });

  it('creates deterministic idempotency keys and deduplicates offline queue entries', () => {
    const key = createOccurrenceIdempotencyKey('occ-1', 'taken');
    expect(key).toBe('occ-occ-1-taken');

    const item = {
      ...buildLockScreenSafeReminder({
        occurrenceId: 'occ-1',
        alertId: 'alert-1',
        scheduledAtIso: '2026-12-26T02:30:00.000Z',
        timezone: 'Asia/Kolkata',
        idempotencyKey: key,
      }),
      status: 'taken' as const,
    };

    const q1 = enqueueOfflineReminderAction([], item);
    const q2 = enqueueOfflineReminderAction(q1, item);

    expect(q1).toHaveLength(1);
    expect(q2).toHaveLength(1);
    expect(q2[0]?.status).toBe('taken');
  });
});
