package com.kutucuk.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * JS köprüsü: odak sayacı başlat / duraklat / devam et / bitir.
 * Sistem bildirimi ve alarm, uygulama arka planda veya kapalıyken de çalışır.
 */
@CapacitorPlugin(name = "KutucukFocus")
class KutucukFocusPlugin : Plugin() {

    @PluginMethod
    fun start(call: PluginCall) {
        val seconds = (call.getInt("seconds") ?: 600).coerceIn(1, 7_200)
        val total = (call.getInt("totalSeconds") ?: seconds).coerceIn(seconds, 7_200)
        val task = call.getString("task")?.trim()?.take(140)?.ifBlank { "Küçük bir odak" } ?: "Küçük bir odak"
        val endAt = KutucukFocusStore.start(context, seconds, total, task)
        val shown = KutucukFocusNotification.canPost(context)
        if (shown) {
            KutucukFocusNotification.showCountdown(context, task, endAt)
            KutucukFocusAlarm.schedule(context, endAt)
        }
        KutucukWidgetProvider.refresh(context)
        call.resolve(JSObject().put("shown", shown).put("endAt", endAt))
    }

    @PluginMethod
    fun pause(call: PluginCall) {
        val snapshot = KutucukFocusStore.read(context)
        if (!snapshot.active) {
            call.resolve(JSObject().put("active", false))
            return
        }
        val remaining = (call.getInt("remaining") ?: snapshot.remainingSeconds).coerceIn(0, 7_200)
        val task = call.getString("task")?.trim()?.take(140) ?: snapshot.task
        if (remaining <= 0) {
            stopFocus(context)
            call.resolve(JSObject().put("active", false))
            return
        }
        KutucukFocusStore.pause(context, remaining, task)
        KutucukFocusAlarm.cancel(context)
        if (KutucukFocusNotification.canPost(context)) {
            KutucukFocusNotification.showPaused(context, task, remaining)
        }
        KutucukWidgetProvider.refresh(context)
        call.resolve(JSObject().put("active", true).put("remaining", remaining))
    }

    @PluginMethod
    fun resume(call: PluginCall) {
        start(call)
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        stopFocus(context)
        call.resolve()
    }

    @PluginMethod
    fun state(call: PluginCall) {
        val snapshot = KutucukFocusStore.read(context)
        call.resolve(
            JSObject()
                .put("active", snapshot.active)
                .put("running", snapshot.running)
                .put("remaining", snapshot.remainingSeconds)
                .put("totalSeconds", snapshot.totalSeconds)
                .put("task", snapshot.task)
                .put("endAt", snapshot.endAt),
        )
    }

    private fun stopFocus(context: android.content.Context) {
        KutucukFocusStore.stop(context)
        KutucukFocusAlarm.cancel(context)
        KutucukFocusNotification.cancel(context)
        KutucukWidgetProvider.refresh(context)
    }
}
