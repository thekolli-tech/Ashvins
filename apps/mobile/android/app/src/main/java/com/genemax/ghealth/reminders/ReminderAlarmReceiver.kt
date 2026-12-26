package com.genemax.ghealth.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Invoked by Android AlarmManager when a scheduled reminder triggers.
 * Always displays lock-screen-safe generic text.
 */
class ReminderAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val occurrenceKey = intent.getStringExtra(EXTRA_OCCURRENCE_KEY) ?: return
        ReminderNotificationHelper.showSafeReminder(context, occurrenceKey.hashCode())
    }

    companion object {
        const val EXTRA_OCCURRENCE_KEY = "ghealth_occurrence_key"
    }
}
