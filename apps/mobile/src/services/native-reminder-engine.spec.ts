const mockNative = {
  scheduleReminder: jest.fn(),
  cancelReminder: jest.fn(),
  rescheduleReminder: jest.fn(),
  getScheduledReminders: jest.fn(),
  checkExactAlarmPermission: jest.fn(),
  requestExactAlarmPermission: jest.fn(),
};

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  NativeModules: { JiyaReminderEngine: mockNative },
}));

import {
  cancelNativeMedicineReminder,
  checkNativeExactAlarmPermission,
  computeNextTriggerMillis,
  listNativeScheduledReminders,
  rescheduleNativeMedicineReminder,
  scheduleNativeMedicineReminder,
} from './native-reminder-engine';

describe('native-reminder-engine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('computes today future trigger and rolls past times to tomorrow', () => {
    const now = new Date('2026-12-31T10:00:00');
    const laterToday = new Date(computeNextTriggerMillis('14:30', now)!);
    expect(laterToday.getDate()).toBe(31);
    expect(laterToday.getHours()).toBe(14);
    expect(laterToday.getMinutes()).toBe(30);

    const tomorrow = new Date(computeNextTriggerMillis('08:00', now)!);
    expect(tomorrow.getDate()).toBe(1);
    expect(tomorrow.getHours()).toBe(8);
    expect(computeNextTriggerMillis('bad-time', now)).toBeNull();
  });

  it('schedules, reschedules, lists, and cancels native reminders', async () => {
    mockNative.scheduleReminder.mockResolvedValue({
      scheduled: true,
      exact: true,
      triggerAtMillis: 123456,
      notificationsEnabled: true,
    });
    mockNative.rescheduleReminder.mockResolvedValue({
      scheduled: true,
      exact: false,
      triggerAtMillis: 789012,
      notificationsEnabled: true,
    });
    mockNative.cancelReminder.mockResolvedValue(true);
    mockNative.getScheduledReminders.mockResolvedValue([
      { id: 'med-1', triggerAtMillis: 123456, repeatDaily: true, updatedAtMillis: 123 },
    ]);
    mockNative.checkExactAlarmPermission.mockResolvedValue({
      canScheduleExactAlarms: false,
      notificationsEnabled: true,
    });

    const scheduled = await scheduleNativeMedicineReminder({
      id: 'med-1',
      timeHhmm: '14:30',
      now: new Date('2026-12-31T10:00:00'),
    });
    expect(scheduled?.exact).toBe(true);
    expect(mockNative.scheduleReminder).toHaveBeenCalledTimes(1);

    const rescheduled = await rescheduleNativeMedicineReminder({
      id: 'med-1',
      timeHhmm: '20:00',
      now: new Date('2026-12-31T10:00:00'),
    });
    expect(rescheduled?.exact).toBe(false);
    expect(mockNative.rescheduleReminder).toHaveBeenCalledTimes(1);

    const list = await listNativeScheduledReminders();
    expect(list).toHaveLength(1);

    const perm = await checkNativeExactAlarmPermission();
    expect(perm.canScheduleExactAlarms).toBe(false);

    expect(await cancelNativeMedicineReminder('med-1')).toBe(true);
    expect(mockNative.cancelReminder).toHaveBeenCalledWith('med-1');
  });
});
