import type { AuthenticatedUser } from '../auth/auth.types';
import {
  EscalationSchedulerService,
  type DueEscalationCandidate,
} from './escalation-scheduler.service';
import type { EscalationService } from './escalation.service';

describe('EscalationSchedulerService', () => {
  const actor: AuthenticatedUser = {
    id: '22222222-2222-4222-8222-222222222222',
    firebaseUid: 'fb-uid-1',
    fullName: 'Test Patient',
    phone: '+917013010045',
    email: null,
    status: 'active',
    roles: ['PATIENT'],
    onboardingCompleted: true,
    patientProfileId: '33333333-3333-4333-8333-333333333333',
  };

  const now = new Date('2026-12-31T12:00:00Z');

  it('escalates only due enabled items, suppresses duplicates, and isolates item failures', async () => {
    const recordEscalationDelivery = jest
      .fn()
      .mockResolvedValueOnce({ delivered: true, duplicate: false })
      .mockResolvedValueOnce({ delivered: false, duplicate: true })
      .mockRejectedValueOnce(new Error('transient DB error'));

    const scheduler = new EscalationSchedulerService({
      recordEscalationDelivery,
    } as unknown as EscalationService);

    const candidates: DueEscalationCandidate[] = [
      {
        actor,
        patientId: actor.patientProfileId!,
        alertId: 'a1',
        recipientId: actor.id,
        scheduledAt: new Date('2026-12-31T10:30:00Z'), // 90m ago -> due (>= 60m)
        kind: 'missed_reminder',
        escalationEnabled: true,
      },
      {
        actor,
        patientId: actor.patientProfileId!,
        alertId: 'a2',
        recipientId: actor.id,
        scheduledAt: new Date('2026-12-31T11:45:00Z'), // 15m ago -> not due
        kind: 'missed_reminder',
        escalationEnabled: true,
      },
      {
        actor,
        patientId: actor.patientProfileId!,
        alertId: 'a3',
        recipientId: actor.id,
        scheduledAt: new Date('2026-12-31T09:00:00Z'), // 180m ago -> disabled
        kind: 'missed_checkin',
        escalationEnabled: false,
      },
      {
        actor,
        patientId: actor.patientProfileId!,
        alertId: 'a4',
        recipientId: actor.id,
        scheduledAt: new Date('2026-12-31T09:30:00Z'), // 150m ago -> duplicate
        kind: 'missed_checkin',
        escalationEnabled: true,
      },
      {
        actor,
        patientId: actor.patientProfileId!,
        alertId: 'a5',
        recipientId: actor.id,
        scheduledAt: new Date('2026-12-31T09:30:00Z'), // 150m ago -> error isolated
        kind: 'missed_checkin',
        escalationEnabled: true,
      },
    ];

    const summary = await scheduler.processDueEscalations(candidates, now);
    expect(summary).toEqual({
      evaluated: 5,
      escalated: 1,
      suppressedDuplicate: 1,
      skippedNotDue: 2,
      failed: 1,
    });
    expect(recordEscalationDelivery).toHaveBeenCalledTimes(3);
  });
});
