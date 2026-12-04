package com.kutucuk.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

/**
 * 0.16.0 · Health Connect köprüsü.
 *
 * Yalnızca bugünün adım toplamı ve son uyku oturumunun süresi okunur.
 * Değerler yalnızca çağrı yanıtıyla web katmanına döner; Kutucuk sunucusuna
 * gönderilmez. İzin verilmezse hiçbir sorgu çalışmaz.
 */
@CapacitorPlugin(name = "Health")
class HealthPlugin : Plugin() {
    companion object {
        private val STEPS_PERMISSION = HealthPermission.getReadPermission(StepsRecord::class)
        private val SLEEP_PERMISSION = HealthPermission.getReadPermission(SleepSessionRecord::class)
        private val PERMISSIONS = setOf(STEPS_PERMISSION, SLEEP_PERMISSION)
    }

    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null
    private var pendingCall: PluginCall? = null

    override fun load() {
        val activity = bridge.activity
        if (activity is ComponentActivity) {
            permissionLauncher = activity.registerForActivityResult(
                PermissionController.createRequestPermissionResultContract(),
            ) { granted ->
                val call = pendingCall
                pendingCall = null
                if (call != null) {
                    // Adım izni yeterli; uyku izni verilmezse yalnızca uyku okunmaz.
                    call.resolve(
                        JSObject()
                            .put("granted", granted.contains(STEPS_PERMISSION))
                            .put("sleepGranted", granted.contains(SLEEP_PERMISSION)),
                    )
                }
            }
        }
    }

    private fun unavailableReason(): String? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return "Health Connect için Android 8 veya üzeri gerekir."
        return when (HealthConnectClient.getSdkStatus(context)) {
            HealthConnectClient.SDK_AVAILABLE -> null
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "Health Connect uygulamasını güncelle."
            else -> "Bu cihazda Health Connect bulunamadı. Play Store'dan yükleyebilirsin."
        }
    }

    @PluginMethod
    fun available(call: PluginCall) {
        val reason = unavailableReason()
        call.resolve(JSObject().put("available", reason == null).put("reason", reason ?: ""))
    }

    @PluginMethod
    fun connect(call: PluginCall) {
        val reason = unavailableReason()
        if (reason != null) {
            call.reject(reason)
            return
        }
        val launcher = permissionLauncher
        if (launcher == null) {
            call.reject("İzin ekranı açılamadı. Android uygulamasını yeniden başlat.")
            return
        }
        pendingCall = call
        launcher.launch(PERMISSIONS)
    }

    /** Android 14 ayarları veya Health Connect uygulaması mağaza sayfası. */
    @PluginMethod
    fun openSettings(call: PluginCall) {
        try {
            val intent = Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            call.resolve()
        } catch (_: Exception) {
            try {
                val market = Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse("market://details?id=com.google.android.apps.healthdata"),
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(market)
                call.resolve()
            } catch (error: Exception) {
                call.reject(error.message ?: "Health Connect ayarları açılamadı.")
            }
        }
    }

    @PluginMethod
    fun readToday(call: PluginCall) {
        val reason = unavailableReason()
        if (reason != null) {
            call.reject(reason)
            return
        }
        CoroutineScope(Dispatchers.Main).launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.contains(STEPS_PERMISSION)) {
                    call.reject("Önce Health Connect'e bağlan ve adım iznini ver.")
                    return@launch
                }
                val sleepGranted = granted.contains(SLEEP_PERMISSION)

                val now = Instant.now()
                val start = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant()
                val aggregate = client.aggregate(
                    AggregateRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(start, now),
                    ),
                )
                val steps = aggregate[StepsRecord.COUNT_TOTAL] ?: 0L

                val sleepMinutes = if (sleepGranted) {
                    val sleepRecords = client.readRecords(
                        ReadRecordsRequest(
                            recordType = SleepSessionRecord::class,
                            timeRangeFilter = TimeRangeFilter.between(start.minus(1, ChronoUnit.DAYS), now),
                            ascendingOrder = false,
                        ),
                    ).records
                    val lastSleep = sleepRecords.maxByOrNull { it.endTime }
                    lastSleep?.let {
                        Duration.between(it.startTime, it.endTime).toMinutes().coerceAtLeast(0)
                    } ?: 0L
                } else {
                    0L
                }

                call.resolve(
                    JSObject()
                        .put("steps", steps)
                        .put("sleepMinutes", sleepMinutes)
                        .put("sleepGranted", sleepGranted)
                        .put("syncedAt", now.toString()),
                )
            } catch (error: Exception) {
                call.reject(error.message ?: "Health Connect okunamadı.")
            }
        }
    }
}
