package com.genemax.ghealth.reminders

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class ReminderEngineModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "JiyaReminderEngine"

    @ReactMethod
    fun scheduleReminder(id: String, triggerAtMillis: Double, repeatDaily: Boolean, promise: Promise) {
        try {
            val cleanId = id.trim()
            if (cleanId.isEmpty()) {
                promise.reject("INVALID_ID", "Reminder ID must not be empty.")
                return
            }
            val trigger = triggerAtMillis.toLong()
            val now = System.currentTimeMillis()
            if (trigger <= now && !repeatDaily) {
                promise.reject("EXPIRED_TRIGGER", "Reminder trigger time must be in the future.")
                return
            }
            val effectiveTrigger = if (repeatDaily) {
                ReminderStore.computeNextDailyTrigger(trigger, now)
            } else {
                trigger
            }

            val isExact = ReminderScheduler.schedule(reactContext, cleanId, effectiveTrigger)
            ReminderStore.upsert(
                reactContext,
                PersistedReminder(
                    id = cleanId,
                    triggerAtMillis = effectiveTrigger,
                    repeatDaily = repeatDaily,
                    updatedAtMillis = now,
                    lastScheduledExact = isExact,
                ),
            )
            val result = Arguments.createMap().apply {
                putBoolean("scheduled", true)
                putBoolean("exact", isExact)
                putDouble("triggerAtMillis", effectiveTrigger.toDouble())
                putBoolean(
                    "notificationsEnabled",
                    NotificationManagerCompat.from(reactContext).areNotificationsEnabled(),
                )
            }
            promise.resolve(result)
        } catch (err: Exception) {
            promise.reject("SCHEDULE_FAILED", err.message ?: "Unable to schedule reminder.")
        }
    }

    @ReactMethod
    fun cancelReminder(id: String, promise: Promise) {
        try {
            val cleanId = id.trim()
            ReminderScheduler.cancel(reactContext, cleanId)
            ReminderStore.remove(reactContext, cleanId)
            promise.resolve(true)
        } catch (err: Exception) {
            promise.reject("CANCEL_FAILED", err.message ?: "Unable to cancel reminder.")
        }
    }

    @ReactMethod
    fun rescheduleReminder(id: String, triggerAtMillis: Double, repeatDaily: Boolean, promise: Promise) {
        try {
            val cleanId = id.trim()
            ReminderScheduler.cancel(reactContext, cleanId)
            scheduleReminder(cleanId, triggerAtMillis, repeatDaily, promise)
        } catch (err: Exception) {
            promise.reject("RESCHEDULE_FAILED", err.message ?: "Unable to reschedule reminder.")
        }
    }

    @ReactMethod
    fun getScheduledReminders(promise: Promise) {
        try {
            val list = ReminderStore.getAll(reactContext)
            val arr = Arguments.createArray()
            for (item in list) {
                arr.pushMap(
                    Arguments.createMap().apply {
                        putString("id", item.id)
                        putDouble("triggerAtMillis", item.triggerAtMillis.toDouble())
                        putBoolean("repeatDaily", item.repeatDaily)
                        putDouble("updatedAtMillis", item.updatedAtMillis.toDouble())
                    },
                )
            }
            promise.resolve(arr)
        } catch (err: Exception) {
            promise.reject("LIST_FAILED", err.message ?: "Unable to read scheduled reminders.")
        }
    }

    @ReactMethod
    fun checkExactAlarmPermission(promise: Promise) {
        try {
            val result = Arguments.createMap().apply {
                putBoolean("canScheduleExactAlarms", ReminderScheduler.canScheduleExactAlarms(reactContext))
                putBoolean(
                    "notificationsEnabled",
                    NotificationManagerCompat.from(reactContext).areNotificationsEnabled(),
                )
            }
            promise.resolve(result)
        } catch (err: Exception) {
            promise.reject("PERM_CHECK_FAILED", err.message ?: "Unable to check exact-alarm permission.")
        }
    }

    @ReactMethod
    fun rescheduleAllReminders(promise: Promise) {
        try {
            val summary = ReminderScheduler.rescheduleAllActive(reactContext)
            val result = Arguments.createMap().apply {
                putInt("rescheduledCount", summary.rescheduledCount)
                putInt("exactCount", summary.exactCount)
                putInt("inexactCount", summary.inexactCount)
                putInt("removedExpiredCount", summary.removedExpiredCount)
                putBoolean("canScheduleExactAlarms", summary.canScheduleExactAlarms)
            }
            promise.resolve(result)
        } catch (err: Exception) {
            promise.reject("RESCHEDULE_ALL_FAILED", err.message ?: "Unable to reschedule reminders.")
        }
    }

    @ReactMethod
    fun getReminderDiagnostics(promise: Promise) {
        try {
            val list = ReminderStore.getAll(reactContext)
            val arr = Arguments.createArray()
            for (item in list) {
                val registered = ReminderScheduler.isAlarmRegistered(reactContext, item.id)
                arr.pushMap(
                    Arguments.createMap().apply {
                        putString("id", item.id)
                        putDouble("triggerAtMillis", item.triggerAtMillis.toDouble())
                        putBoolean("repeatDaily", item.repeatDaily)
                        putBoolean("alarmRegistered", registered)
                        putString("schedulingMode", if (item.lastScheduledExact) "exact" else "inexact")
                        putDouble("updatedAtMillis", item.updatedAtMillis.toDouble())
                    },
                )
            }
            val result = Arguments.createMap().apply {
                putInt("activeCount", list.size)
                putBoolean("canScheduleExactAlarms", ReminderScheduler.canScheduleExactAlarms(reactContext))
                putBoolean(
                    "notificationsEnabled",
                    NotificationManagerCompat.from(reactContext).areNotificationsEnabled(),
                )
                putArray("reminders", arr)
            }
            promise.resolve(result)
        } catch (err: Exception) {
            promise.reject("DIAGNOSTICS_FAILED", err.message ?: "Unable to read reminder diagnostics.")
        }
    }

    @ReactMethod
    fun requestExactAlarmPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                !ReminderScheduler.canScheduleExactAlarms(reactContext)
            ) {
                val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (intent.resolveActivity(reactContext.packageManager) == null) {
                    promise.reject("SETTINGS_UNAVAILABLE", "Exact-alarm settings screen is unavailable on this device.")
                    return
                }
                reactContext.startActivity(intent)
                promise.resolve(false)
                return
            }
            promise.resolve(true)
        } catch (err: ActivityNotFoundException) {
            promise.reject("SETTINGS_UNAVAILABLE", err.message ?: "Exact-alarm settings screen is unavailable.")
        } catch (err: Exception) {
            promise.reject("PERM_REQUEST_FAILED", err.message ?: "Unable to open exact-alarm settings.")
        }
    }
}
