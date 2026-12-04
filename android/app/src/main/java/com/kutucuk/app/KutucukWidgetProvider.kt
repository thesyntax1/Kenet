package com.kutucuk.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews

/**
 * Ana ekran widget'ı: bugünün görevi, seri ve kıvılcım.
 * Dokununca uygulama açılır. Veri, JS köprüsü tarafından SharedPreferences'a yazılır.
 */
class KutucukWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            appWidgetManager.updateAppWidget(appWidgetId, buildViews(context))
        }
    }

    companion object {
        fun refresh(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, KutucukWidgetProvider::class.java))
            if (ids.isEmpty()) return
            for (id in ids) manager.updateAppWidget(id, buildViews(context))
        }

        private fun buildViews(context: Context): RemoteViews {
            val prefs = context.getSharedPreferences(KutucukWidgetPlugin.PREFS, Context.MODE_PRIVATE)
            val views = RemoteViews(context.packageName, R.layout.widget_kutucuk)
            val task = prefs.getString("task", null) ?: "Kutunu aç, bugünün küçük davetini gör."
            val streak = prefs.getInt("streak", 0)
            val sparks = prefs.getInt("sparks", 0)
            val done = prefs.getBoolean("done", false)
            val focus = KutucukFocusStore.read(context)

            views.setTextViewText(R.id.widget_task, task)
            views.setTextViewText(R.id.widget_streak, context.getString(R.string.widget_streak, streak))
            views.setTextViewText(R.id.widget_sparks, context.getString(R.string.widget_sparks, sparks))
            views.setTextViewText(
                R.id.widget_status,
                context.getString(
                    when {
                        focus.running -> R.string.widget_focus_running
                        focus.active && focus.remainingSeconds > 0 -> R.string.widget_focus_paused
                        focus.active -> R.string.widget_focus_done
                        done -> R.string.widget_done
                        else -> R.string.widget_open
                    }
                )
            )

            if (focus.active && focus.remainingSeconds > 0) {
                views.setViewVisibility(R.id.widget_focus_row, View.VISIBLE)
                views.setTextViewText(
                    R.id.widget_focus_label,
                    context.getString(R.string.widget_focus_label, focus.task)
                )
                if (focus.running) {
                    views.setViewVisibility(R.id.widget_focus_chrono, View.VISIBLE)
                    views.setViewVisibility(R.id.widget_focus_paused, View.GONE)
                    views.setChronometer(R.id.widget_focus_chrono, focus.endAt, null, true)
                    views.setChronometerCountDown(R.id.widget_focus_chrono, true)
                } else {
                    views.setViewVisibility(R.id.widget_focus_chrono, View.GONE)
                    views.setViewVisibility(R.id.widget_focus_paused, View.VISIBLE)
                    views.setTextViewText(
                        R.id.widget_focus_paused,
                        context.getString(R.string.widget_focus_remaining, focus.remainingSeconds / 60, focus.remainingSeconds % 60)
                    )
                }
            } else {
                views.setViewVisibility(R.id.widget_focus_row, View.GONE)
            }

            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pending = PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, pending)
            return views
        }
    }
}
