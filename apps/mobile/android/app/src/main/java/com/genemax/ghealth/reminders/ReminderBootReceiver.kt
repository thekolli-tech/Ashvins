package com.genemax.ghealth.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * Recovery receiver for device reboot, clock change, timezone change, and app updates.
 * Restores all active persisted reminders from ReminderStore independently.
 */
class ReminderBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            -> {
                Log.i("GHealthReminders", "Recovery trigger received: ${intent.action}")
                ReminderNotificationHelper.ensureChannel(context)
                val now = System.currentTimeMillis()
                val persisted = ReminderStore.getAll(context)
                var restoredCount = 0

                for (reminder in persisted) {
                    try {
                        if (reminder.triggerAtMillis <= now && !reminder.repeatDaily) {
                            // Remove expired one-shot reminders without firing stale alerts.
                            ReminderStore.remove(context, reminder.id)
                            continue
                        }
                        val nextTrigger = if (reminder.repeatDaily) {
                            ReminderStore.computeNextDailyTrigger(reminder.triggerAtMillis, now)
                        } else {
                            reminder.triggerAtMillis
                        }
                        if (nextTrigger != reminder.triggerAtMillis) {
                            ReminderStore.upsert(
                                context,
                                reminder.copy(triggerAtMillis = nextTrigger, updatedAtMillis = now),
                            )
                        }
                        ReminderScheduler.schedule(context, reminder.id, nextTrigger)
                        restoredCount += 1
                    } catch (err: Exception) {
                        Log.w("GHealthReminders", "Failed restoring reminder id=${reminder.id}: ${err.javaClass.simpleName}")
                    }
                }
                Log.i("GHealthReminders", "Restored $restoredCount active reminder(s) after ${intent.action}")
            }
        }
    }
}
