package com.genemax.ghealth.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.NotificationManagerCompat

/**
 * Invoked by Android AlarmManager when a scheduled reminder triggers.
 * Always displays lock-screen-safe generic text, deduplicates repeat fires,
 * and reschedules the next occurrence for daily reminders.
 */
class ReminderAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val occurrenceKey = intent.getStringExtra(EXTRA_OCCURRENCE_KEY) ?: return
        val now = System.currentTimeMillis()

        if (!ReminderStore.markFiredIfNotDuplicate(context, occurrenceKey, now)) {
            Log.i("GHealthReminders", "Duplicate alarm suppressed for id=$occurrenceKey")
            return
        }

        val notificationsAllowed = NotificationManagerCompat.from(context).areNotificationsEnabled()
        if (notificationsAllowed) {
            Log.i("GHealthReminders", "Alarm fired id=$occurrenceKey at=$now")
            ReminderNotificationHelper.showSafeReminder(context, occurrenceKey.hashCode())
        } else {
            Log.w("GHealthReminders", "Notification skipped (permission denied) for id=$occurrenceKey")
        }

        val persisted = ReminderStore.getById(context, occurrenceKey)
        if (persisted != null) {
            if (persisted.repeatDaily) {
                val nextTrigger = ReminderStore.computeNextDailyTrigger(
                    persisted.triggerAtMillis,
                    now + 1_000L,
                )
                val isExact = ReminderScheduler.schedule(context, persisted.id, nextTrigger)
                ReminderStore.upsert(
                    context,
                    persisted.copy(
                        triggerAtMillis = nextTrigger,
                        updatedAtMillis = now,
                        lastScheduledExact = isExact,
                    ),
                )
            } else {
                ReminderStore.remove(context, occurrenceKey)
            }
        }
    }

    companion object {
        const val EXTRA_OCCURRENCE_KEY = "ghealth_occurrence_key"
    }
}
