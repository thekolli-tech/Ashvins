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
    private const val CHANNEL_NAME = "Jiya One Reminders"
    const val SAFE_TITLE = "Jiya One"
    const val SAFE_BODY = "You have a scheduled reminder. Open Jiya One to view the details."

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
            ensureCategoryChannels(manager)
        }
    }

    /**
     * Registers lock-screen-private Android notification channels for Tier 1 FCM categories.
     * Completely separate from the offline medicine reminder channel (ghealth_reminders).
     */
    private fun ensureCategoryChannels(manager: NotificationManager) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val channels = listOf(
            Triple("appointments", "Appointments", NotificationManager.IMPORTANCE_DEFAULT),
            Triple("guardian", "Family & Guardian", NotificationManager.IMPORTANCE_HIGH),
            Triple("pharmacy", "Pharmacy & Refills", NotificationManager.IMPORTANCE_DEFAULT),
            Triple("vault", "Health Vault", NotificationManager.IMPORTANCE_DEFAULT),
            Triple("jiva", "Jiva Companion", NotificationManager.IMPORTANCE_DEFAULT),
            Triple("account", "Account & Security", NotificationManager.IMPORTANCE_DEFAULT),
            Triple("care_alerts", "Care Alerts", NotificationManager.IMPORTANCE_HIGH),
        )
        for ((id, name, importance) in channels) {
            if (manager.getNotificationChannel(id) == null) {
                val ch = NotificationChannel(id, name, importance).apply {
                    description = "Jiya One $name notifications (lock-screen private)"
                    lockscreenVisibility = NotificationCompat.VISIBILITY_PRIVATE
                    enableVibration(true)
                }
                manager.createNotificationChannel(ch)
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
