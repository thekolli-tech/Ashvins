package com.genemax.ghealth.reminders

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

data class PersistedReminder(
    val id: String,
    val triggerAtMillis: Long,
    val repeatDaily: Boolean,
    val updatedAtMillis: Long,
    val lastFiredAtMillis: Long = 0L,
    val lastScheduledExact: Boolean = false,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("triggerAtMillis", triggerAtMillis)
        put("repeatDaily", repeatDaily)
        put("updatedAtMillis", updatedAtMillis)
        put("lastFiredAtMillis", lastFiredAtMillis)
        put("lastScheduledExact", lastScheduledExact)
    }

    companion object {
        fun fromJson(obj: JSONObject): PersistedReminder? {
            val id = obj.optString("id", "").trim()
            if (id.isEmpty()) return null
            val trigger = obj.optLong("triggerAtMillis", -1L)
            if (trigger <= 0L) return null
            return PersistedReminder(
                id = id,
                triggerAtMillis = trigger,
                repeatDaily = obj.optBoolean("repeatDaily", false),
                updatedAtMillis = obj.optLong("updatedAtMillis", System.currentTimeMillis()),
                lastFiredAtMillis = obj.optLong("lastFiredAtMillis", 0L),
                lastScheduledExact = obj.optBoolean("lastScheduledExact", false),
            )
        }
    }
}

/**
 * SharedPreferences-backed persistence for active Android AlarmManager reminders.
 * Stores ONLY stable reminder IDs and scheduling timestamps — zero medicine names or PHI.
 */
object ReminderStore {
    private const val PREFS_NAME = "jiya_one_reminders_store"
    private const val KEY_REMINDERS = "active_reminders_json"
    private const val DUPLICATE_WINDOW_MS = 60_000L

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Synchronized
    fun getAll(context: Context): List<PersistedReminder> {
        val raw = prefs(context).getString(KEY_REMINDERS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val item = PersistedReminder.fromJson(arr.getJSONObject(i))
                    if (item != null) add(item)
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    @Synchronized
    private fun saveAll(context: Context, items: List<PersistedReminder>) {
        val arr = JSONArray()
        for (item in items) {
            arr.put(item.toJson())
        }
        prefs(context).edit().putString(KEY_REMINDERS, arr.toString()).apply()
    }

    @Synchronized
    fun upsert(context: Context, reminder: PersistedReminder) {
        val next = getAll(context).filterNot { it.id == reminder.id }.toMutableList()
        next.add(reminder)
        saveAll(context, next)
    }

    @Synchronized
    fun remove(context: Context, id: String) {
        val next = getAll(context).filterNot { it.id == id }
        saveAll(context, next)
    }

    @Synchronized
    fun getById(context: Context, id: String): PersistedReminder? =
        getAll(context).firstOrNull { it.id == id }

    /**
     * Marks a reminder fired atomically and returns false if already fired within 60s
     * to prevent duplicate notifications.
     */
    @Synchronized
    fun markFiredIfNotDuplicate(context: Context, id: String, nowMillis: Long): Boolean {
        val existing = getById(context, id) ?: return true
        if (existing.lastFiredAtMillis > 0L && (nowMillis - existing.lastFiredAtMillis) < DUPLICATE_WINDOW_MS) {
            return false
        }
        upsert(context, existing.copy(lastFiredAtMillis = nowMillis, updatedAtMillis = nowMillis))
        return true
    }

    fun computeNextDailyTrigger(previousTriggerMillis: Long, nowMillis: Long): Long {
        if (previousTriggerMillis > nowMillis) return previousTriggerMillis
        val cal = Calendar.getInstance().apply { timeInMillis = previousTriggerMillis }
        while (cal.timeInMillis <= nowMillis) {
            cal.add(Calendar.DAY_OF_YEAR, 1)
        }
        return cal.timeInMillis
    }
}
