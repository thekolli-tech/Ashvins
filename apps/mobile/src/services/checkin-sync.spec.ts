import { enqueueOfflineCheckin } from './checkin-sync';

describe('offline check-in sync queue', () => {
  it('deduplicates repeated check-ins for the same scheduledAt timestamp', () => {
    const q1 = enqueueOfflineCheckin([], {
      scheduledAt: '2026-12-26T04:00:00.000Z',
      status: 'pending',
    });
    const q2 = enqueueOfflineCheckin(q1, {
      scheduledAt: '2026-12-26T04:00:00.000Z',
      status: 'completed',
    });

    expect(q1).toHaveLength(1);
    expect(q2).toHaveLength(1);
    expect(q2[0]?.status).toBe('completed');
    expect(q2[0]?.synced).toBe(false);
  });
});
