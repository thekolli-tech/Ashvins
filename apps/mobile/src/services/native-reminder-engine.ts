import { NativeModules, Platform } from 'react-native';

export interface NativeScheduleResult {
  scheduled: boolean;
  exact: boolean;
  triggerAtMillis: number;
  notificationsEnabled: boolean;
}

export interface NativeScheduledReminder {
  id: string;
  triggerAtMillis: number;
  repeatDaily: boolean;
  updatedAtMillis: number;
}

export interface NativeExactAlarmStatus {
  canScheduleExactAlarms: boolean;
  notificationsEnabled: boolean;
}

export interface NativeRescheduleAllResult {
  rescheduledCount: number;
  exactCount: number;
  inexactCount: number;
  removedExpiredCount: number;
  canScheduleExactAlarms: boolean;
}

export interface NativeReminderDiagnosticItem {
  id: string;
  triggerAtMillis: number;
  repeatDaily: boolean;
  alarmRegistered: boolean;
  schedulingMode: 'exact' | 'inexact';
  updatedAtMillis: number;
}

export interface NativeReminderDiagnostics {
  activeCount: number;
  canScheduleExactAlarms: boolean;
  notificationsEnabled: boolean;
  reminders: NativeReminderDiagnosticItem[];
}

interface JiyaReminderEngineNative {
  scheduleReminder: (
    id: string,
    triggerAtMillis: number,
    repeatDaily: boolean,
  ) => Promise<NativeScheduleResult>;
  cancelReminder: (id: string) => Promise<boolean>;
  rescheduleReminder: (
    id: string,
    triggerAtMillis: number,
    repeatDaily: boolean,
  ) => Promise<NativeScheduleResult>;
  getScheduledReminders: () => Promise<NativeScheduledReminder[]>;
  checkExactAlarmPermission: () => Promise<NativeExactAlarmStatus>;
  requestExactAlarmPermission: () => Promise<boolean>;
  rescheduleAllReminders?: () => Promise<NativeRescheduleAllResult>;
  getReminderDiagnostics?: () => Promise<NativeReminderDiagnostics>;
}

function getNativeModule(): JiyaReminderEngineNative | null {
  if (Platform.OS !== 'android') return null;
  const mod = (NativeModules as { JiyaReminderEngine?: JiyaReminderEngineNative }).JiyaReminderEngine;
  return mod && typeof mod.scheduleReminder === 'function' ? mod : null;
}

export function isNativeReminderEngineAvailable(): boolean {
  return getNativeModule() !== null;
}

/**
 * Computes the next trigger epoch millis for an HH:mm daily reminder time.
 */
export function computeNextTriggerMillis(hhmm: string, now = new Date()): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const target = new Date(now.getTime());
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

export async function scheduleNativeMedicineReminder(params: {
  id: string;
  timeHhmm: string;
  repeatDaily?: boolean;
  now?: Date;
}): Promise<NativeScheduleResult | null> {
  const mod = getNativeModule();
  if (!mod) return null;
  const triggerAtMillis = computeNextTriggerMillis(params.timeHhmm, params.now);
  if (!triggerAtMillis) {
    throw new Error(`Invalid reminder time "${params.timeHhmm}". Expected HH:mm.`);
  }
  return mod.scheduleReminder(params.id, triggerAtMillis, params.repeatDaily ?? true);
}

export async function rescheduleNativeMedicineReminder(params: {
  id: string;
  timeHhmm: string;
  repeatDaily?: boolean;
  now?: Date;
}): Promise<NativeScheduleResult | null> {
  const mod = getNativeModule();
  if (!mod) return null;
  const triggerAtMillis = computeNextTriggerMillis(params.timeHhmm, params.now);
  if (!triggerAtMillis) {
    throw new Error(`Invalid reminder time "${params.timeHhmm}". Expected HH:mm.`);
  }
  return mod.rescheduleReminder(params.id, triggerAtMillis, params.repeatDaily ?? true);
}

export async function cancelNativeMedicineReminder(id: string): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod) return false;
  return mod.cancelReminder(id);
}

export async function listNativeScheduledReminders(): Promise<NativeScheduledReminder[]> {
  const mod = getNativeModule();
  if (!mod) return [];
  return mod.getScheduledReminders();
}

export async function checkNativeExactAlarmPermission(): Promise<NativeExactAlarmStatus> {
  const mod = getNativeModule();
  if (!mod) {
    return { canScheduleExactAlarms: false, notificationsEnabled: false };
  }
  return mod.checkExactAlarmPermission();
}

export async function requestNativeExactAlarmPermission(): Promise<boolean> {
  const mod = getNativeModule();
  if (!mod) return false;
  return mod.requestExactAlarmPermission();
}

export async function rescheduleAllNativeReminders(): Promise<NativeRescheduleAllResult | null> {
  const mod = getNativeModule();
  if (!mod || typeof mod.rescheduleAllReminders !== 'function') return null;
  return mod.rescheduleAllReminders();
}

export async function getNativeReminderDiagnostics(): Promise<NativeReminderDiagnostics | null> {
  const mod = getNativeModule();
  if (!mod || typeof mod.getReminderDiagnostics !== 'function') return null;
  return mod.getReminderDiagnostics();
}

/**
 * Rechecks exact-alarm permission when returning from Android Settings (AppState -> active)
 * and reschedules all persisted active reminders when permission is granted or changed.
 */
export async function syncExactAlarmPermissionOnResume(
  previousGranted: boolean | null,
): Promise<{
  status: NativeExactAlarmStatus;
  rescheduled: NativeRescheduleAllResult | null;
}> {
  const status = await checkNativeExactAlarmPermission();
  let rescheduled: NativeRescheduleAllResult | null = null;
  if (
    status.canScheduleExactAlarms !== previousGranted ||
    status.canScheduleExactAlarms
  ) {
    rescheduled = await rescheduleAllNativeReminders();
  }
  return { status, rescheduled };
}
