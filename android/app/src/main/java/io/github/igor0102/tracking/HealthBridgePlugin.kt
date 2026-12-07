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
import androidx.health.connect.client.request.AggregateGroupByDurationRequest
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
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId

/**
 * Health Connect (decisión D2): solo lectura de peso, pasos, sesiones de ejercicio (con distancia, pulso,
 * calorías y recorrido si lo hay). Samsung Health llega a través de Health Connect.
 * Puente para la web: status, connect, connectHistory y read.
 * Historial (v3.6.0): sin el permiso READ_HEALTH_DATA_HISTORY Android solo deja leer los 30 días anteriores a dar
 * permiso. Se pide aparte (connectHistory) porque no todos los móviles lo tienen; se pide por su nombre para no
 * depender de la versión de la librería. Las lecturas van por páginas para traer años de datos.
 * v3.7.0: pasos de un día hora a hora con sus apps de origen (hours), permiso de lectura en segundo plano para el
 * widget de pasos (connectBackground) y datos para el widget (widgetSync).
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

    private val history = "android.permission.health.READ_HEALTH_DATA_HISTORY"
    private val background = StepsWidgetWorker.BACKGROUND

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
                StepsWidget.setBackground(context, background in granted)
                call.resolve(JSObject().put("available", true).put("granted", JSArray(granted.toList())).put("all", granted.containsAll(permissions)).put("history", history in granted)
                    .put("background", background in granted).put("widgets", StepsWidget.hasWidgets(context)))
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

    @PluginMethod
    fun connectHistory(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está instalado o necesita actualizarse")
            return
        }
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, setOf(history))
        startActivityForResult(call, intent, "connectResult")
    }

    @PluginMethod
    fun connectBackground(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está instalado o necesita actualizarse")
            return
        }
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, setOf(background))
        startActivityForResult(call, intent, "connectResult")
    }

    @ActivityCallback
    private fun connectResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        scope.launch {
            try {
                val granted = client().permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("granted", JSArray(granted.toList())).put("all", granted.containsAll(permissions)).put("history", history in granted)
                    .put("background", background in granted))
                StepsWidget.setBackground(context, background in granted)
                if (background in granted) StepsWidgetWorker.runNow(context)
            } catch (e: Exception) {
                call.reject("Health Connect no responde: ${e.message}")
            }
        }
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

    // Pasos de un día (AAAA-MM-DD) en 24 horas y las apps de las que vienen.
    @PluginMethod
    fun hours(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está disponible")
            return
        }
        val day = try { LocalDate.parse(call.getString("date") ?: "") } catch (e: Exception) { LocalDate.now() }
        scope.launch {
            try {
                val c = client()
                val from = day.atStartOfDay()
                val to = from.plusDays(1)
                val arr = LongArray(24)
                c.aggregateGroupByDuration(AggregateGroupByDurationRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(from, to), Duration.ofHours(1))).forEach {
                    val h = LocalDateTime.ofInstant(it.startTime, ZoneId.systemDefault()).hour
                    arr[h] += it.result[StepsRecord.COUNT_TOTAL] ?: 0L
                }
                val total = c.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(from, to)))
                val origins = JSArray(total.dataOrigins.map { it.packageName })
                call.resolve(JSObject().put("date", day.toString()).put("hours", JSArray(arr.toList())).put("origins", origins))
            } catch (e: Exception) {
                call.reject("No se pudieron leer los pasos por horas: ${e.message}")
            }
        }
    }

    // La app pasa al widget los pasos de hoy, el objetivo y el último peso (para las kcal).
    @PluginMethod
    fun widgetSync(call: PluginCall) {
        val count = call.getDouble("count")?.toLong() ?: 0L
        StepsWidget.save(context, count, call.getInt("goal"), call.getDouble("kg"))
        call.resolve()
    }

    private suspend fun weights(c: HealthConnectClient, since: Instant): JSONArray {
        val arr = JSONArray()
        var token: String? = null
        do {
            val page = c.readRecords(ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.after(since), pageSize = 1000, pageToken = token))
            page.records.forEach { arr.put(JSONObject().put("time", it.time.toEpochMilli()).put("kg", it.weight.inKilograms)) }
            token = page.pageToken
        } while (!token.isNullOrEmpty())
        return arr
    }

    // Pasos por día, de año en año (como mucho desde 2010) para no pedir miles de días de golpe.
    private suspend fun steps(c: HealthConnectClient, since: Instant): JSONArray {
        val zone = ZoneId.systemDefault()
        val first = LocalDateTime.ofInstant(maxOf(since, Instant.parse("2010-01-01T00:00:00Z")), zone).toLocalDate().atStartOfDay()
        val end = LocalDateTime.now(zone).toLocalDate().plusDays(1).atStartOfDay()
        val arr = JSONArray()
        var from = first
        while (from.isBefore(end)) {
            val to = minOf(from.plusDays(366), end)
            c.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(from, to), Period.ofDays(1))).forEach {
                val n = it.result[StepsRecord.COUNT_TOTAL] ?: return@forEach
                if (n > 0) arr.put(JSONObject().put("date", it.startTime.toLocalDate().toString()).put("count", n))
            }
            from = to
        }
        return arr
    }

    private suspend fun sessions(c: HealthConnectClient, since: Instant): JSONArray {
        val arr = JSONArray()
        val list = mutableListOf<ExerciseSessionRecord>()
        var token: String? = null
        do {
            val page = c.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, TimeRangeFilter.after(since), pageSize = 1000, pageToken = token))
            list.addAll(page.records)
            token = page.pageToken
        } while (!token.isNullOrEmpty())
        for (s in list) {
            val o = JSONObject().put("start", s.startTime.toEpochMilli()).put("end", s.endTime.toEpochMilli())
                .put("type", s.exerciseType).put("title", s.title ?: "").put("app", s.metadata.dataOrigin.packageName)
            try {
                val agg = c.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL, HeartRateRecord.BPM_AVG, TotalCaloriesBurnedRecord.ENERGY_TOTAL), TimeRangeFilter.between(s.startTime, s.endTime)))
                agg[DistanceRecord.DISTANCE_TOTAL]?.let { o.put("distanceM", it.inMeters) }
                agg[HeartRateRecord.BPM_AVG]?.let { o.put("avgHr", it) }
                agg[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.let { o.put("kcal", it.inKilocalories) }
            } catch (e: Exception) {
                o.put("aggError", e.message ?: "sin detalle")   // sin distancia ni pulso, pero la sesión llega igual
            }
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
