import type { ReminderOccurrenceAction } from '@g-health/shared-types';

export interface LocalReminderRecord {
  occurrenceId: string;
  alertId: string;
  scheduledAtIso: string;
  timezone: string;
  /** Lock-screen-safe generic text ONLY — never medicine names or diagnoses. */
  notificationTitle: 'Jiya One';
  notificationBody: 'You have a scheduled reminder. Open Jiya One to view the details.';
  status: 'pending' | ReminderOccurrenceAction | 'missed';
  idempotencyKey: string;
  synced: boolean;
}

export interface ExactAlarmStatus {
  canScheduleExactAlarms: boolean;
  notificationsEnabled: boolean;
  degradedReason?: string;
}

/**
 * Contract for the native Kotlin Android reminder engine:
 * - Exact timing: AlarmManager (gracefully degrades when permission is denied)
 * - Deferred background sync: WorkManager
 * - Recovery: BOOT_COMPLETED, TIME_SET, TIMEZONE_CHANGED, MY_PACKAGE_REPLACED
 *
 * NOTE: Force-stopping the app in Android Settings prevents alarms and background
 * work from running until the user reopens Jiya One.
 */
export interface NativeReminderEngine {
  checkPermissions(): Promise<ExactAlarmStatus>;
  schedule(reminder: LocalReminderRecord): Promise<void>;
  cancel(occurrenceId: string): Promise<void>;
  rescheduleAll(reminders: LocalReminderRecord[]): Promise<void>;
}

export function buildLockScreenSafeReminder(params: {
  occurrenceId: string;
  alertId: string;
  scheduledAtIso: string;
  timezone: string;
  idempotencyKey: string;
}): LocalReminderRecord {
  return {
    ...params,
    notificationTitle: 'Jiya One',
    notificationBody: 'You have a scheduled reminder. Open Jiya One to view the details.',
    status: 'pending',
    synced: false,
  };
}

export function createOccurrenceIdempotencyKey(
  occurrenceId: string,
  action: ReminderOccurrenceAction,
): string {
  return `occ-${occurrenceId}-${action}`;
}

/**
 * Merges an offline action with an existing queue idempotently so reconnecting
 * never creates duplicate Taken/Skipped/Later entries.
 */
export function enqueueOfflineReminderAction(
  queue: readonly LocalReminderRecord[],
  updated: LocalReminderRecord,
): LocalReminderRecord[] {
  const index = queue.findIndex((item) => item.idempotencyKey === updated.idempotencyKey);
  if (index >= 0) {
    return queue.map((item, i) => (i === index ? { ...updated, synced: false } : item));
  }
  return [...queue, { ...updated, synced: false }];
}
