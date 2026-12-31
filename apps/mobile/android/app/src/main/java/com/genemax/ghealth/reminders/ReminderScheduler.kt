package com.genemax.ghealth.reminders

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

data class RescheduleSummary(
    val rescheduledCount: Int,
    val exactCount: Int,
    val inexactCount: Int,
    val removedExpiredCount: Int,
    val canScheduleExactAlarms: Boolean,
)

/**
 * Native Android AlarmManager scheduler with graceful exact-alarm degradation.
 * WorkManager handles deferred background sync; AlarmManager handles exact timing.
 */
object ReminderScheduler {
    private const val LOG_TAG = "GHealthReminders"

    fun canScheduleExactAlarms(context: Context): Boolean {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            alarmManager.canScheduleExactAlarms()
        } else {
            true
        }
    }

    fun isAlarmRegistered(context: Context, occurrenceKey: String): Boolean {
        val intent = Intent(context, ReminderAlarmReceiver::class.java)
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            occurrenceKey.hashCode(),
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
        )
        return pendingIntent != null
    }

    fun schedule(context: Context, occurrenceKey: String, triggerAtMillis: Long): Boolean {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ReminderAlarmReceiver::class.java).apply {
            putExtra(ReminderAlarmReceiver.EXTRA_OCCURRENCE_KEY, occurrenceKey)
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            occurrenceKey.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val exact = if (canScheduleExactAlarms(context)) {
            try {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pendingIntent,
                )
                true
            } catch (secErr: SecurityException) {
                Log.w(LOG_TAG, "Exact alarm denied for id=$occurrenceKey; falling back to inexact: ${secErr.javaClass.simpleName}")
                alarmManager.setAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pendingIntent,
                )
                false
            }
        } else {
            alarmManager.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                triggerAtMillis,
                pendingIntent,
            )
            false
        }
        Log.i(LOG_TAG, "Scheduled id=$occurrenceKey mode=${if (exact) "exact" else "inexact"} triggerAt=$triggerAtMillis")
        return exact
    }

    fun cancel(context: Context, occurrenceKey: String) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ReminderAlarmReceiver::class.java)
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            occurrenceKey.hashCode(),
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
        )
        if (pendingIntent != null) {
            alarmManager.cancel(pendingIntent)
            pendingIntent.cancel()
        }
    }

    /**
     * Re-evaluates every persisted reminder, removes expired one-shot entries,
     * rolls daily reminders forward safely, and replaces each PendingIntent in-place
     * using the current exact-alarm permission state.
     */
    fun rescheduleAllActive(context: Context): RescheduleSummary {
        ReminderNotificationHelper.ensureChannel(context)
        val now = System.currentTimeMillis()
        val persisted = ReminderStore.getAll(context)
        var rescheduledCount = 0
        var exactCount = 0
        var inexactCount = 0
        var removedExpiredCount = 0

        for (reminder in persisted) {
            try {
                if (reminder.triggerAtMillis <= now && !reminder.repeatDaily) {
                    cancel(context, reminder.id)
                    ReminderStore.remove(context, reminder.id)
                    removedExpiredCount += 1
                    continue
                }
                val nextTrigger = if (reminder.repeatDaily) {
                    ReminderStore.computeNextDailyTrigger(reminder.triggerAtMillis, now)
                } else {
                    reminder.triggerAtMillis
                }
                val isExact = schedule(context, reminder.id, nextTrigger)
                ReminderStore.upsert(
                    context,
                    reminder.copy(
                        triggerAtMillis = nextTrigger,
                        updatedAtMillis = now,
                        lastScheduledExact = isExact,
                    ),
                )
                rescheduledCount += 1
                if (isExact) exactCount += 1 else inexactCount += 1
            } catch (err: Exception) {
                Log.w(LOG_TAG, "Failed rescheduling reminder id=${reminder.id}: ${err.javaClass.simpleName}")
            }
        }

        val canExact = canScheduleExactAlarms(context)
        Log.i(
            LOG_TAG,
            "Rescheduled count=$rescheduledCount exact=$exactCount inexact=$inexactCount removedExpired=$removedExpiredCount canExact=$canExact",
        )
        return RescheduleSummary(
            rescheduledCount = rescheduledCount,
            exactCount = exactCount,
            inexactCount = inexactCount,
            removedExpiredCount = removedExpiredCount,
            canScheduleExactAlarms = canExact,
        )
    }
}
