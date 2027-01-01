import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { EscalationSchedulerController } from './escalation-scheduler.controller';
import type { EscalationSchedulerService } from './escalation-scheduler.service';

describe('EscalationSchedulerController', () => {
  const originalSecret = process.env.ESCALATION_CRON_SECRET;
  const mockScheduler = {
    processDueEscalations: jest.fn(),
  } as unknown as EscalationSchedulerService;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.ESCALATION_CRON_SECRET;
  });

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.ESCALATION_CRON_SECRET;
    } else {
      process.env.ESCALATION_CRON_SECRET = originalSecret;
    }
  });

  it('fails closed with 503 when ESCALATION_CRON_SECRET is unset', async () => {
    const controller = new EscalationSchedulerController(mockScheduler);
    await expect(controller.runSweep('anything')).rejects.toThrow(ServiceUnavailableException);
    expect(mockScheduler.processDueEscalations).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid secret with 401', async () => {
    process.env.ESCALATION_CRON_SECRET = 'test-cron-secret-value';
    const controller = new EscalationSchedulerController(mockScheduler);
    await expect(controller.runSweep(undefined, undefined)).rejects.toThrow(UnauthorizedException);
    await expect(controller.runSweep('wrong-secret')).rejects.toThrow(UnauthorizedException);
    await expect(controller.runSweep(undefined, 'Bearer wrong')).rejects.toThrow(UnauthorizedException);
    expect(mockScheduler.processDueEscalations).not.toHaveBeenCalled();
  });

  it('executes sweep and returns non-PHI summary with valid x-cron-secret or Bearer', async () => {
    process.env.ESCALATION_CRON_SECRET = 'test-cron-secret-value';
    (mockScheduler.processDueEscalations as jest.Mock).mockResolvedValue({
      evaluated: 0,
      escalated: 0,
      suppressedDuplicate: 0,
      skippedNotDue: 0,
      failed: 0,
    });
    const controller = new EscalationSchedulerController(mockScheduler);

    const r1 = await controller.runSweep('test-cron-secret-value');
    expect(r1.ok).toBe(true);
    expect(r1.summary.evaluated).toBe(0);

    const r2 = await controller.runSweep(undefined, 'Bearer test-cron-secret-value');
    expect(r2.ok).toBe(true);
    expect(mockScheduler.processDueEscalations).toHaveBeenCalledTimes(2);
  });
});
