package io.github.igor0102.tracking

import android.content.Context
import android.os.Build
import android.util.Log
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.CoroutineWorker
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.time.LocalDate
import java.time.LocalDateTime

/**
 * Trae los pasos de hoy de Health Connect para el widget, aunque la app esté cerrada. Necesita el permiso
 * «leer en segundo plano» (READ_HEALTH_DATA_IN_BACKGROUND, se pide desde Ajustes → Vinculaciones). Sin él, o si
 * Health Connect no responde, el widget sigue con lo último que trajo la app.
 */
class StepsWidgetWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        if (!StepsWidget.hasWidgets(applicationContext)) return Result.success()
        val count = readToday(applicationContext)
        if (count != null) StepsWidget.save(applicationContext, count) else StepsWidget.done(applicationContext)
        return Result.success()
    }

    companion object {
        const val BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"

        fun runNow(c: Context) {
            WorkManager.getInstance(c).enqueue(OneTimeWorkRequestBuilder<StepsWidgetWorker>().build())
        }

        suspend fun readToday(c: Context): Long? {
            if (Build.VERSION.SDK_INT < 26 || HealthConnectClient.getSdkStatus(c) != HealthConnectClient.SDK_AVAILABLE) return null
            return try {
                val client = HealthConnectClient.getOrCreate(c)
                val bg = BACKGROUND in client.permissionController.getGrantedPermissions()
                StepsWidget.setBackground(c, bg)
                val start = LocalDate.now().atStartOfDay()
                val r = client.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(start, LocalDateTime.now())))
                r[StepsRecord.COUNT_TOTAL] ?: 0L
            } catch (e: Exception) {
                Log.w("StepsWidget", "No se pudieron leer los pasos en segundo plano: ${e.message}")
                null
            }
        }
    }
}
