const mockNative = {
  scheduleReminder: jest.fn(),
  cancelReminder: jest.fn(),
  rescheduleReminder: jest.fn(),
  getScheduledReminders: jest.fn(),
  checkExactAlarmPermission: jest.fn(),
  requestExactAlarmPermission: jest.fn(),
  rescheduleAllReminders: jest.fn(),
  getReminderDiagnostics: jest.fn(),
};

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  NativeModules: { JiyaReminderEngine: mockNative },
}));

import {
  cancelNativeMedicineReminder,
  checkNativeExactAlarmPermission,
  computeNextTriggerMillis,
  getNativeReminderDiagnostics,
  listNativeScheduledReminders,
  requestNativeExactAlarmPermission,
  rescheduleAllNativeReminders,
  rescheduleNativeMedicineReminder,
  scheduleNativeMedicineReminder,
  syncExactAlarmPermissionOnResume,
} from './native-reminder-engine';

describe('native-reminder-engine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('computes today future trigger, rolls past times to tomorrow, and handles 12 AM / 12 PM & midnight rollover', () => {
    const morning = new Date('2026-12-31T10:00:00');
    const laterToday = new Date(computeNextTriggerMillis('14:30', morning)!);
    expect(laterToday.getDate()).toBe(31);
    expect(laterToday.getHours()).toBe(14);
    expect(laterToday.getMinutes()).toBe(30);

    const tomorrow = new Date(computeNextTriggerMillis('08:00', morning)!);
    expect(tomorrow.getDate()).toBe(1);
    expect(tomorrow.getFullYear()).toBe(2027);
    expect(tomorrow.getHours()).toBe(8);

    const noon = new Date(computeNextTriggerMillis('12:00', morning)!);
    expect(noon.getDate()).toBe(31);
    expect(noon.getHours()).toBe(12);
    expect(noon.getMinutes()).toBe(0);

    const lateNight = new Date('2026-12-31T23:55:00');
    const midnight = new Date(computeNextTriggerMillis('00:00', lateNight)!);
    expect(midnight.getFullYear()).toBe(2027);
    expect(midnight.getMonth()).toBe(0);
    expect(midnight.getDate()).toBe(1);
    expect(midnight.getHours()).toBe(0);
    expect(midnight.getMinutes()).toBe(0);

    expect(computeNextTriggerMillis('bad-time', morning)).toBeNull();
  });

  it('schedules multiple daily reminders, reschedules, lists, and cancels with stable IDs', async () => {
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
      { id: 'med-1-08:00', triggerAtMillis: 123456, repeatDaily: true, updatedAtMillis: 123 },
      { id: 'med-1-20:00', triggerAtMillis: 223456, repeatDaily: true, updatedAtMillis: 123 },
    ]);

    const now = new Date('2026-12-31T10:00:00');
    const first = await scheduleNativeMedicineReminder({ id: 'med-1-08:00', timeHhmm: '08:00', now });
    const second = await scheduleNativeMedicineReminder({ id: 'med-1-20:00', timeHhmm: '20:00', now });
    expect(first?.exact).toBe(true);
    expect(second?.exact).toBe(true);
    expect(mockNative.scheduleReminder).toHaveBeenCalledTimes(2);
    expect(mockNative.scheduleReminder.mock.calls[0][0]).toBe('med-1-08:00');
    expect(mockNative.scheduleReminder.mock.calls[1][0]).toBe('med-1-20:00');

    const rescheduled = await rescheduleNativeMedicineReminder({
      id: 'med-1-20:00',
      timeHhmm: '21:15',
      now,
    });
    expect(rescheduled?.exact).toBe(false);
    expect(mockNative.rescheduleReminder).toHaveBeenCalledTimes(1);

    const list = await listNativeScheduledReminders();
    expect(list).toHaveLength(2);

    expect(await cancelNativeMedicineReminder('med-1-20:00')).toBe(true);
    expect(mockNative.cancelReminder).toHaveBeenCalledWith('med-1-20:00');
  });

  it('handles permission granted, denied, revoked, and granted after returning from Settings', async () => {
    mockNative.rescheduleAllReminders.mockResolvedValue({
      rescheduledCount: 2,
      exactCount: 2,
      inexactCount: 0,
      removedExpiredCount: 0,
      canScheduleExactAlarms: true,
    });

    // Denied initially -> no reschedule needed
    mockNative.checkExactAlarmPermission.mockResolvedValueOnce({
      canScheduleExactAlarms: false,
      notificationsEnabled: true,
    });
    const denied = await syncExactAlarmPermissionOnResume(false);
    expect(denied.status.canScheduleExactAlarms).toBe(false);
    expect(denied.rescheduled).toBeNull();
    expect(mockNative.rescheduleAllReminders).not.toHaveBeenCalled();

    // Granted after returning from Settings -> reschedules all active reminders as exact
    mockNative.checkExactAlarmPermission.mockResolvedValueOnce({
      canScheduleExactAlarms: true,
      notificationsEnabled: true,
    });
    const granted = await syncExactAlarmPermissionOnResume(false);
    expect(granted.status.canScheduleExactAlarms).toBe(true);
    expect(granted.rescheduled?.exactCount).toBe(2);
    expect(mockNative.rescheduleAllReminders).toHaveBeenCalledTimes(1);

    // Revoked later -> reschedules all active reminders back to inexact fallback
    mockNative.checkExactAlarmPermission.mockResolvedValueOnce({
      canScheduleExactAlarms: false,
      notificationsEnabled: true,
    });
    mockNative.rescheduleAllReminders.mockResolvedValueOnce({
      rescheduledCount: 2,
      exactCount: 0,
      inexactCount: 2,
      removedExpiredCount: 0,
      canScheduleExactAlarms: false,
    });
    const revoked = await syncExactAlarmPermissionOnResume(true);
    expect(revoked.status.canScheduleExactAlarms).toBe(false);
    expect(revoked.rescheduled?.inexactCount).toBe(2);
    expect(mockNative.rescheduleAllReminders).toHaveBeenCalledTimes(2);
  });

  it('exposes safe non-PHI diagnostics and handles unavailable settings cleanly', async () => {
    mockNative.checkExactAlarmPermission.mockResolvedValue({
      canScheduleExactAlarms: false,
      notificationsEnabled: true,
    });
    mockNative.requestExactAlarmPermission.mockRejectedValue(
      new Error('Exact-alarm settings screen is unavailable on this device.'),
    );
    mockNative.getReminderDiagnostics.mockResolvedValue({
      activeCount: 1,
      canScheduleExactAlarms: true,
      notificationsEnabled: true,
      reminders: [
        {
          id: 'med-1-20:00',
          triggerAtMillis: 1798718700000,
          repeatDaily: true,
          alarmRegistered: true,
          schedulingMode: 'exact',
          updatedAtMillis: 1798718500000,
        },
      ],
    });
    mockNative.rescheduleAllReminders.mockResolvedValue({
      rescheduledCount: 1,
      exactCount: 1,
      inexactCount: 0,
      removedExpiredCount: 1,
      canScheduleExactAlarms: true,
    });

    const perm = await checkNativeExactAlarmPermission();
    expect(perm.canScheduleExactAlarms).toBe(false);
    await expect(requestNativeExactAlarmPermission()).rejects.toThrow('unavailable');

    const diag = await getNativeReminderDiagnostics();
    expect(diag?.activeCount).toBe(1);
    expect(diag?.reminders[0]?.schedulingMode).toBe('exact');
    expect(diag?.reminders[0]?.alarmRegistered).toBe(true);
    expect(diag?.reminders[0]).not.toHaveProperty('medicineName');

    const summary = await rescheduleAllNativeReminders();
    expect(summary?.removedExpiredCount).toBe(1);
  });
});
