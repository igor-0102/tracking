package io.github.igor0102.tracking

import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseRouteResult
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId

/**
 * Health Connect (decisión D2): solo lectura de peso, pasos, sesiones de ejercicio (con distancia, pulso,
 * calorías y recorrido si lo hay). Samsung Health llega a través de Health Connect.
 * Puente para la web: status, connect y read.
 */
@CapacitorPlugin(name = "HealthBridge")
class HealthBridgePlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val permissions = setOf(
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
    )

    private fun sdkStatus(): Int =
        if (Build.VERSION.SDK_INT < 26) HealthConnectClient.SDK_UNAVAILABLE else HealthConnectClient.getSdkStatus(context)

    private fun client() = HealthConnectClient.getOrCreate(context)

    @PluginMethod
    fun status(call: PluginCall) {
        val s = sdkStatus()
        if (s != HealthConnectClient.SDK_AVAILABLE) {
            call.resolve(JSObject().put("available", false).put("needsUpdate", s == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED).put("granted", JSArray()))
            return
        }
        scope.launch {
            try {
                val granted = client().permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("available", true).put("granted", JSArray(granted.toList())).put("all", granted.containsAll(permissions)))
            } catch (e: Exception) {
                call.reject("Health Connect no responde: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun connect(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está instalado o necesita actualizarse")
            return
        }
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, permissions)
        startActivityForResult(call, intent, "connectResult")
    }

    @ActivityCallback
    private fun connectResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val granted = PermissionController.createRequestPermissionResultContract().parseResult(result.resultCode, result.data)
        call.resolve(JSObject().put("granted", JSArray(granted.toList())).put("all", granted.containsAll(permissions)))
    }

    @PluginMethod
    fun read(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está disponible")
            return
        }
        val since = Instant.ofEpochMilli((call.getDouble("since") ?: (System.currentTimeMillis() - 30L * 86400000L).toDouble()).toLong())
        val types = call.getObject("types") ?: JSObject()
        scope.launch {
            try {
                val c = client()
                val granted = c.permissionController.getGrantedPermissions()
                val out = JSObject()
                if (types.optBoolean("weight", true) && HealthPermission.getReadPermission(WeightRecord::class) in granted) out.put("weights", weights(c, since))
                if (types.optBoolean("steps", true) && HealthPermission.getReadPermission(StepsRecord::class) in granted) out.put("steps", steps(c, since))
                if (types.optBoolean("sessions", true) && HealthPermission.getReadPermission(ExerciseSessionRecord::class) in granted) out.put("sessions", sessions(c, since))
                call.resolve(out)
            } catch (e: Exception) {
                call.reject("No se pudieron leer los datos: ${e.message}")
            }
        }
    }

    private suspend fun weights(c: HealthConnectClient, since: Instant): JSONArray {
        val arr = JSONArray()
        c.readRecords(ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.after(since))).records.forEach {
            arr.put(JSONObject().put("time", it.time.toEpochMilli()).put("kg", it.weight.inKilograms))
        }
        return arr
    }

    private suspend fun steps(c: HealthConnectClient, since: Instant): JSONArray {
        val zone = ZoneId.systemDefault()
        val from = LocalDateTime.ofInstant(since, zone).toLocalDate().atStartOfDay()
        val to = LocalDateTime.now(zone).toLocalDate().plusDays(1).atStartOfDay()
        val arr = JSONArray()
        c.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(from, to), Period.ofDays(1))).forEach {
            val n = it.result[StepsRecord.COUNT_TOTAL] ?: return@forEach
            arr.put(JSONObject().put("date", it.startTime.toLocalDate().toString()).put("count", n))
        }
        return arr
    }

    private suspend fun sessions(c: HealthConnectClient, since: Instant): JSONArray {
        val arr = JSONArray()
        for (s in c.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, TimeRangeFilter.after(since))).records) {
            val agg = c.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL, HeartRateRecord.BPM_AVG, TotalCaloriesBurnedRecord.ENERGY_TOTAL), TimeRangeFilter.between(s.startTime, s.endTime)))
            val o = JSONObject().put("start", s.startTime.toEpochMilli()).put("end", s.endTime.toEpochMilli())
                .put("type", s.exerciseType).put("title", s.title ?: "").put("app", s.metadata.dataOrigin.packageName)
            agg[DistanceRecord.DISTANCE_TOTAL]?.let { o.put("distanceM", it.inMeters) }
            agg[HeartRateRecord.BPM_AVG]?.let { o.put("avgHr", it) }
            agg[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.let { o.put("kcal", it.inKilocalories) }
            val route = s.exerciseRouteResult
            if (route is ExerciseRouteResult.Data) {
                val pts = JSONArray()
                route.exerciseRoute.route.forEach { p ->
                    pts.put(JSONArray().put(p.latitude).put(p.longitude).put(p.altitude?.inMeters ?: JSONObject.NULL).put(p.time.toEpochMilli()))
                }
                o.put("route", pts)
            }
            arr.put(o)
        }
        return arr
    }
}
