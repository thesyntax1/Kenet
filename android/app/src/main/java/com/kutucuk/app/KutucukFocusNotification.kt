package com.kutucuk.app

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import kotlin.math.max

/**
 * Kilit ekranında görünen, sessiz ve kullanıcı başlatmalı odak bildirimi.
 * Android'de modern sürümlerde üçüncü taraf kilit ekranı widget'ı yok; bu
 * bildirim, sistemin izin verdiği ölçüde kilit ekranında canlı sayaç gösterir.
 */
object KutucukFocusNotification {
    const val CHANNEL_ID = "kutucuk_focus"
    private const val NOTIFICATION_ID = 4102
    private const val REQUEST_CODE = 4102

    fun canPost(context: Context): Boolean {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
        }
        return true
    }

    fun showCountdown(context: Context, task: String, endAt: Long) {
        if (!canPost(context)) return
        ensureChannel(context)
        val notification = base(context, task)
            .setContentTitle("Odak sayacı")
            .setContentText(task)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setWhen(endAt)
            .setShowWhen(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSubText("Kutucuk · sessiz sayaç")
            .build()
        notify(context, notification)
    }

    fun showPaused(context: Context, task: String, remainingSeconds: Int) {
        if (!canPost(context)) return
        ensureChannel(context)
        val remaining = formatRemaining(remainingSeconds)
        val notification = base(context, task)
            .setContentTitle("Odak molada")
            .setContentText("$task · $remaining kaldı")
            .setUsesChronometer(false)
            .setShowWhen(false)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSubText("Kutucuk · devam etmek için dokun")
            .build()
        notify(context, notification)
    }

    fun showDone(context: Context, task: String) {
        if (!canPost(context)) return
        ensureChannel(context)
        val notification = base(context, task)
            .setContentTitle("Süre doldu")
            .setContentText(task)
            .setUsesChronometer(false)
            .setShowWhen(false)
            .setOngoing(false)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setSubText("Kutucuk · hazırsan görevi işaretle")
            .build()
        notify(context, notification)
    }

    fun cancel(context: Context) {
        NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    }

    private fun base(context: Context, task: String): NotificationCompat.Builder =
        NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_kutucuk)
            .setColor(0xFFF5B942.toInt())
            .setContentIntent(openIntent(context))
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setSilent(true)
            .setAutoCancel(false)
            .setContentText(task)

    private fun notify(context: Context, notification: Notification) {
        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
        } catch (_: SecurityException) {
            /* izin yarışı: sessizce yoksay */
        }
    }

    private fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Odak sayacı",
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = "Yalnızca odak sayacı çalışırken görünen sessiz, canlı bildirim."
            setShowBadge(false)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            enableVibration(false)
            setSound(null, null)
        }
        manager.createNotificationChannel(channel)
    }

    private fun openIntent(context: Context): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse("kutucuk://gorev")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        return PendingIntent.getActivity(
            context,
            REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun formatRemaining(seconds: Int): String {
        val safe = max(0, seconds)
        return "%02d:%02d".format(safe / 60, safe % 60)
    }
}
