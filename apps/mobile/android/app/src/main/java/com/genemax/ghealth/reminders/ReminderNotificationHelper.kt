package com.genemax.ghealth.reminders

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat

/**
 * Lock-screen-safe notification helper.
 * NEVER displays medicine names, diagnoses, report results, or sensitive health details.
 */
object ReminderNotificationHelper {
    const val CHANNEL_ID = "ghealth_reminders"
    private const val CHANNEL_NAME = "G-Health Reminders"
    const val SAFE_TITLE = "G-Health"
    const val SAFE_BODY = "You have a scheduled reminder. Open G-Health to view the details."

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH,
                ).apply {
                    description = "Scheduled care reminder alerts (lock-screen private)"
                    lockscreenVisibility = NotificationCompat.VISIBILITY_PRIVATE
                    enableVibration(true)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    fun showSafeReminder(context: Context, notificationId: Int) {
        ensureChannel(context)
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(SAFE_TITLE)
            .setContentText(SAFE_BODY)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setAutoCancel(true)
            .build()
        manager.notify(notificationId, notification)
    }
}
