package com.kutucuk.app

import android.content.Context
import kotlin.math.ceil
import kotlin.math.max

/**
 * Odak sayacının cihazdaki tek kaynağı. Widget, kilit ekranı bildirimi ve
 * uygulama aynı SharedPreferences kaydını okur; böylece JS arka planda kalsa
 * bile sayaç sistem tarafından doğru gösterilir.
 */
data class FocusSnapshot(
    val active: Boolean,
    val running: Boolean,
    val endAt: Long,
    val remainingSeconds: Int,
    val totalSeconds: Int,
    val task: String,
)

object KutucukFocusStore {
    const val KEY_ACTIVE = "focus_active"
    const val KEY_RUNNING = "focus_running"
    const val KEY_END_AT = "focus_end_at"
    const val KEY_REMAINING = "focus_remaining"
    const val KEY_TOTAL = "focus_total"
    const val KEY_TASK = "focus_task"

    fun start(context: Context, seconds: Int, totalSeconds: Int, task: String): Long {
        val safeSeconds = max(1, seconds)
        val safeTotal = max(safeSeconds, totalSeconds)
        val endAt = System.currentTimeMillis() + safeSeconds * 1000L
        prefs(context).edit()
            .putBoolean(KEY_ACTIVE, true)
            .putBoolean(KEY_RUNNING, true)
            .putLong(KEY_END_AT, endAt)
            .putInt(KEY_REMAINING, safeSeconds)
            .putInt(KEY_TOTAL, safeTotal)
            .putString(KEY_TASK, task.take(140))
            .putLong("updated_at", System.currentTimeMillis())
            .apply()
        return endAt
    }

    fun pause(context: Context, remainingSeconds: Int, task: String) {
        val safeRemaining = max(0, remainingSeconds)
        prefs(context).edit()
            .putBoolean(KEY_ACTIVE, true)
            .putBoolean(KEY_RUNNING, false)
            .putLong(KEY_END_AT, 0L)
            .putInt(KEY_REMAINING, safeRemaining)
            .putString(KEY_TASK, task.take(140))
            .putLong("updated_at", System.currentTimeMillis())
            .apply()
    }

    fun stop(context: Context) {
        prefs(context).edit()
            .remove(KEY_ACTIVE)
            .remove(KEY_RUNNING)
            .remove(KEY_END_AT)
            .remove(KEY_REMAINING)
            .remove(KEY_TOTAL)
            .remove(KEY_TASK)
            .apply()
    }

    fun markDone(context: Context) {
        prefs(context).edit()
            .putBoolean(KEY_ACTIVE, false)
            .putBoolean(KEY_RUNNING, false)
            .putLong(KEY_END_AT, 0L)
            .putInt(KEY_REMAINING, 0)
            .apply()
    }

    fun read(context: Context): FocusSnapshot {
        val preferences = prefs(context)
        val active = preferences.getBoolean(KEY_ACTIVE, false)
        val running = preferences.getBoolean(KEY_RUNNING, false)
        val endAt = preferences.getLong(KEY_END_AT, 0L)
        val storedRemaining = preferences.getInt(KEY_REMAINING, 0)
        val remaining = if (active && running && endAt > 0) {
            max(0, ceil((endAt - System.currentTimeMillis()) / 1000.0).toInt())
        } else {
            storedRemaining
        }
        return FocusSnapshot(
            active = active,
            running = active && running && remaining > 0,
            endAt = endAt,
            remainingSeconds = remaining,
            totalSeconds = preferences.getInt(KEY_TOTAL, max(1, remaining)),
            task = preferences.getString(KEY_TASK, null) ?: "Küçük bir odak",
        )
    }

    private fun prefs(context: Context) =
        context.getSharedPreferences(KutucukWidgetPlugin.PREFS, Context.MODE_PRIVATE)
}
