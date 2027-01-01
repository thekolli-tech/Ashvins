import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { EscalationSchedulerController } from './escalation-scheduler.controller';
import type { EscalationWorkerService } from './escalation-worker.service';

describe('EscalationSchedulerController (connected pipeline)', () => {
  const originalSecret = process.env.ESCALATION_CRON_SECRET;
  const originalWorkerId = process.env.ESCALATION_WORKER_USER_ID;
  const mockWorker = {
    runConnectedSweep: jest.fn(),
  } as unknown as EscalationWorkerService;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.ESCALATION_CRON_SECRET;
    delete process.env.ESCALATION_WORKER_USER_ID;
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.ESCALATION_CRON_SECRET;
    else process.env.ESCALATION_CRON_SECRET = originalSecret;
    if (originalWorkerId === undefined) delete process.env.ESCALATION_WORKER_USER_ID;
    else process.env.ESCALATION_WORKER_USER_ID = originalWorkerId;
  });

  it('fails closed with 503 when ESCALATION_CRON_SECRET or ESCALATION_WORKER_USER_ID is unset', async () => {
    const controller = new EscalationSchedulerController(mockWorker);
    await expect(controller.runSweep('anything')).rejects.toThrow(ServiceUnavailableException);

    process.env.ESCALATION_CRON_SECRET = 'test-cron-secret-value';
    await expect(controller.runSweep('test-cron-secret-value')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(mockWorker.runConnectedSweep).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid secret with 401', async () => {
    process.env.ESCALATION_CRON_SECRET = 'test-cron-secret-value';
    process.env.ESCALATION_WORKER_USER_ID = '90000000-0000-4000-8000-000000000001';
    const controller = new EscalationSchedulerController(mockWorker);
    await expect(controller.runSweep(undefined, undefined)).rejects.toThrow(UnauthorizedException);
    await expect(controller.runSweep('wrong-secret')).rejects.toThrow(UnauthorizedException);
    await expect(controller.runSweep(undefined, 'Bearer wrong')).rejects.toThrow(UnauthorizedException);
    expect(mockWorker.runConnectedSweep).not.toHaveBeenCalled();
  });

  it('invokes EscalationWorkerService.runConnectedSweep and returns aggregate non-PHI summary', async () => {
    process.env.ESCALATION_CRON_SECRET = 'test-cron-secret-value';
    process.env.ESCALATION_WORKER_USER_ID = '90000000-0000-4000-8000-000000000001';
    (mockWorker.runConnectedSweep as jest.Mock).mockResolvedValue({
      discoveredAlerts: 2,
      queuedDeliveries: 1,
      duplicateDeliveries: 1,
      inAppCreated: 1,
      inAppDuplicates: 1,
      inAppSuppressed: 0,
      alertErrors: 0,
      delivery: {
        claimed: 1,
        sent: 1,
        retried: 0,
        failed: 0,
        skipped: 0,
        invalidTokens: 0,
      },
    });

    const controller = new EscalationSchedulerController(mockWorker);
    const res = await controller.runSweep('test-cron-secret-value');
    expect(res.ok).toBe(true);
    expect(res.summary.discoveredAlerts).toBe(2);
    expect(res.summary.queuedDeliveries).toBe(1);
    expect(res.summary.inAppCreated).toBe(1);
    expect(res.summary.delivery.sent).toBe(1);
    expect(mockWorker.runConnectedSweep).toHaveBeenCalledTimes(1);
    expect(mockWorker.runConnectedSweep).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '90000000-0000-4000-8000-000000000001',
        roles: ['ESCALATION_WORKER'],
      }),
      expect.any(Date),
      25,
    );
  });
});
