import { buildSafeEscalationMessage, shouldEscalate } from './escalation.service';

describe('EscalationService helpers', () => {
  const base = new Date('2026-12-26T08:00:00Z');

  it('escalates only when enabled and elapsed time meets threshold', () => {
    expect(
      shouldEscalate({
        scheduledAt: base,
        now: new Date('2026-12-26T08:30:00Z'),
        thresholdMinutes: 60,
        enabled: true,
      }),
    ).toBe(false);

    expect(
      shouldEscalate({
        scheduledAt: base,
        now: new Date('2026-12-26T09:05:00Z'),
        thresholdMinutes: 60,
        enabled: true,
      }),
    ).toBe(true);

    expect(
      shouldEscalate({
        scheduledAt: base,
        now: new Date('2026-12-26T12:00:00Z'),
        thresholdMinutes: 60,
        enabled: false,
      }),
    ).toBe(false);
  });

  it('always builds lock-screen-safe escalation messages without sensitive health details', () => {
    const msg = buildSafeEscalationMessage();
    expect(msg.title).toBe('G-Health');
    expect(msg.body).not.toMatch(/medicine|tablet|dose|report|diagnosis/i);
  });
});
