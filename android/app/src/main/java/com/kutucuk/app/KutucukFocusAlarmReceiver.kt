package com.kutucuk.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Alarm çaldığında sayaç aktifse "süre doldu" durumuna geçer. */
class KutucukFocusAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != KutucukFocusAlarm.ACTION) return
        val snapshot = KutucukFocusStore.read(context)
        if (!snapshot.active || snapshot.endAt <= 0L) return
        if (snapshot.endAt > System.currentTimeMillis() + 1_500L) {
            KutucukFocusAlarm.schedule(context, snapshot.endAt)
            return
        }
        KutucukFocusStore.markDone(context)
        KutucukFocusNotification.showDone(context, snapshot.task)
        KutucukWidgetProvider.refresh(context)
    }
}
