package com.kutucuk.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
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

            views.setTextViewText(R.id.widget_task, task)
            views.setTextViewText(R.id.widget_streak, context.getString(R.string.widget_streak, streak))
            views.setTextViewText(R.id.widget_sparks, context.getString(R.string.widget_sparks, sparks))
            views.setTextViewText(
                R.id.widget_status,
                context.getString(if (done) R.string.widget_done else R.string.widget_open)
            )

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
