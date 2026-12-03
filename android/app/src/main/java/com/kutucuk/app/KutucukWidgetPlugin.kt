package com.kutucuk.app

import android.content.Context
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * JS -> Android köprüsü: bugünün görevini ve seriyi ana ekran widget'ına yazar.
 * Widget, uygulama kapalıyken de son bilinen durumu gösterir.
 */
@CapacitorPlugin(name = "KutucukWidget")
class KutucukWidgetPlugin : Plugin() {

    @PluginMethod
    fun update(call: PluginCall) {
        val task = call.getString("task") ?: "Bugünün kutusu seni bekliyor."
        val streak = call.getInt("streak") ?: 0
        val sparks = call.getInt("sparks") ?: 0
        val done = call.getBoolean("done") ?: false

        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit()
            .putString("task", task)
            .putInt("streak", streak)
            .putInt("sparks", sparks)
            .putBoolean("done", done)
            .putLong("updated_at", System.currentTimeMillis())
            .apply()

        KutucukWidgetProvider.refresh(context)
        call.resolve()
    }

    @PluginMethod
    fun clear(call: PluginCall) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
        KutucukWidgetProvider.refresh(context)
        call.resolve()
    }

    companion object {
        const val PREFS = "kutucuk_widget"
    }
}
