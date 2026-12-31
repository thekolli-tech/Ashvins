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
                val summary = ReminderScheduler.rescheduleAllActive(context)
                Log.i(
                    "GHealthReminders",
                    "Restored ${summary.rescheduledCount} active reminder(s) (exact=${summary.exactCount}, inexact=${summary.inexactCount}, removedExpired=${summary.removedExpiredCount}) after ${intent.action}",
                )
            }
        }
    }
}
