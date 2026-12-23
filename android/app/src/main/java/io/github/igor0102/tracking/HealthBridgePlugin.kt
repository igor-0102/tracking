package io.github.igor0102.tracking

import android.os.Build
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.aggregate.AggregationResult
import androidx.health.connect.client.contracts.ExerciseRouteRequestContract
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ElevationGainedRecord
import androidx.health.connect.client.records.ExerciseRoute
import androidx.health.connect.client.records.ExerciseRouteResult
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.SpeedRecord
import androidx.health.connect.client.records.StepsCadenceRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Mass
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
import kotlin.reflect.KClass

/**
 * Health Connect (decisión D2): solo lectura de peso, pasos, sesiones de ejercicio (con distancia, pulso,
 * calorías y recorrido si lo hay). Samsung Health llega a través de Health Connect.
 * Puente para la web: status, connect, connectHistory y read.
 * Historial (v3.6.0): sin el permiso READ_HEALTH_DATA_HISTORY Android solo deja leer los 30 días anteriores a dar
 * permiso. Se pide aparte (connectHistory) porque no todos los móviles lo tienen; se pide por su nombre para no
 * depender de la versión de la librería. Las lecturas van por páginas para traer años de datos.
 * v3.7.0: pasos de un día hora a hora con sus apps de origen (hours), permiso de lectura en segundo plano para el
 * widget de pasos (connectBackground) y datos para el widget (widgetSync).
 * v3.13.0: escribir pesos y entrenos (connectWrite, write). Llevan clientRecordId «tracking-…» para sustituirlos o
 * borrarlos después; al leer se saltan los registros de esta app para no traerlos dos veces.
 * v3.14.0: una actividad entera (session): recorrido, pulso, velocidad, cadencia, distancia por tramos, vueltas y totales.
 * El recorrido de otra app no se puede pedir con los demás permisos: Android enseña su propia ventana para cada actividad
 * (connectRoute), con la opción de permitir todos (READ_EXERCISE_ROUTES, solo se concede ahí o en los ajustes).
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
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(SpeedRecord::class),
        HealthPermission.getReadPermission(ElevationGainedRecord::class),
    )

    private val routes = "android.permission.health.READ_EXERCISE_ROUTES"

    private val writePermissions = setOf(
        HealthPermission.getWritePermission(WeightRecord::class),
        HealthPermission.getWritePermission(ExerciseSessionRecord::class),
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
                    .put("background", background in granted).put("widgets", StepsWidget.hasWidgets(context)).put("write", granted.containsAll(writePermissions)).put("routes", routes in granted))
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

    @PluginMethod
    fun connectWrite(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está instalado o necesita actualizarse")
            return
        }
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, writePermissions)
        startActivityForResult(call, intent, "connectResult")
    }

    // Manda pesos y entrenos: { weights: [{date, kg, time}], sessions: [{id, start, end, title}], delWeights: [date], delSessions: [id] }.
    @PluginMethod
    fun write(call: PluginCall) {
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect no está disponible")
            return
        }
        val data = call.data
        scope.launch {
            try {
                val c = client()
                val granted = c.permissionController.getGrantedPermissions()
                if (!granted.containsAll(writePermissions)) {
                    call.reject("Falta el permiso de escribir en Health Connect")
                    return@launch
                }
                val records = toRecords(data)
                records.chunked(500).forEach { c.insertRecords(it) }
                val delW = ids(data.optJSONArray("delWeights")).map { "tracking-w-$it" }
                val delS = ids(data.optJSONArray("delSessions")).map { "tracking-g-$it" }
                if (delW.isNotEmpty()) c.deleteRecords(WeightRecord::class, emptyList(), delW)
                if (delS.isNotEmpty()) c.deleteRecords(ExerciseSessionRecord::class, emptyList(), delS)
                call.resolve(JSObject().put("written", records.size).put("deleted", delW.size + delS.size))
            } catch (e: Exception) {
                call.reject("No se pudo escribir en Health Connect: ${e.message}")
            }
        }
    }

    private fun ids(arr: JSONArray?): List<String> =
        if (arr == null) emptyList() else (0 until arr.length()).map { arr.getString(it) }

    private fun toRecords(data: JSONObject): List<Record> {
        val zone = ZoneId.systemDefault()
        val version = System.currentTimeMillis()
        val out = mutableListOf<Record>()
        val weights = data.optJSONArray("weights") ?: JSONArray()
        for (i in 0 until weights.length()) {
            val o = weights.getJSONObject(i)
            val t = Instant.ofEpochMilli(o.getLong("time"))
            out.add(WeightRecord(time = t, zoneOffset = zone.rules.getOffset(t), weight = Mass.kilograms(o.getDouble("kg")),
                metadata = Metadata.manualEntry(clientRecordId = "tracking-w-" + o.getString("date"), clientRecordVersion = version)))
        }
        val sessions = data.optJSONArray("sessions") ?: JSONArray()
        for (i in 0 until sessions.length()) {
            val o = sessions.getJSONObject(i)
            val start = Instant.ofEpochMilli(o.getLong("start"))
            val end = Instant.ofEpochMilli(o.getLong("end"))
            out.add(ExerciseSessionRecord(startTime = start, startZoneOffset = zone.rules.getOffset(start), endTime = end, endZoneOffset = zone.rules.getOffset(end),
                exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING, title = o.optString("title", "Entreno"),
                metadata = Metadata.manualEntry(clientRecordId = "tracking-g-" + o.getString("id"), clientRecordVersion = version)))
        }
        return out
    }

    private fun mine(r: Record) = r.metadata.dataOrigin.packageName == context.packageName

    @ActivityCallback
    private fun connectResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        scope.launch {
            try {
                val granted = client().permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("granted", JSArray(granted.toList())).put("all", granted.containsAll(permissions)).put("history", history in granted)
                    .put("background", background in granted).put("write", granted.containsAll(writePermissions)))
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

    // La app pasa al widget los pasos de hoy, el objetivo, el último peso (para las kcal) y, desde v3.13.0, los pasos
    // de los últimos días para el widget grande de la semana.
    @PluginMethod
    fun widgetSync(call: PluginCall) {
        val count = call.getDouble("count")?.toLong() ?: 0L
        StepsWidget.save(context, count, call.getInt("goal"), call.getDouble("kg"), call.getObject("days"))
        call.resolve()
    }

    private suspend fun weights(c: HealthConnectClient, since: Instant): JSONArray {
        val arr = JSONArray()
        var token: String? = null
        do {
            val page = c.readRecords(ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.after(since), pageSize = 1000, pageToken = token))
            page.records.forEach { if (!mine(it)) arr.put(JSONObject().put("time", it.time.toEpochMilli()).put("kg", it.weight.inKilograms)) }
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
            list.addAll(page.records.filterNot { mine(it) })
            token = page.pageToken
        } while (!token.isNullOrEmpty())
        for (s in list) {
            val o = JSONObject().put("id", s.metadata.id).put("start", s.startTime.toEpochMilli()).put("end", s.endTime.toEpochMilli())
                .put("type", s.exerciseType).put("title", s.title ?: "").put("app", s.metadata.dataOrigin.packageName)
            try {
                val agg = c.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL, HeartRateRecord.BPM_AVG, TotalCaloriesBurnedRecord.ENERGY_TOTAL), TimeRangeFilter.between(s.startTime, s.endTime)))
                agg[DistanceRecord.DISTANCE_TOTAL]?.let { o.put("distanceM", it.inMeters) }
                agg[HeartRateRecord.BPM_AVG]?.let { o.put("avgHr", it) }
                agg[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.let { o.put("kcal", it.inKilocalories) }
            } catch (e: Exception) {
                o.put("aggError", e.message ?: "sin detalle")   // sin distancia ni pulso, pero la sesión llega igual
            }
            arr.put(o)
        }
        return arr
    }

    /* ---------- v3.14.0 · una actividad entera ---------- */

    // { id } → todo lo que Health Connect tenga de esa actividad. Lo que falte (sin dato o sin permiso) no sale.
    @PluginMethod
    fun session(call: PluginCall) {
        val id = call.getString("id") ?: ""
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE || id.isEmpty()) {
            call.reject("Health Connect no está disponible")
            return
        }
        scope.launch {
            try {
                val c = client()
                val s = c.readRecord(ExerciseSessionRecord::class, id).record
                val out = JSObject().put("id", id).put("start", s.startTime.toEpochMilli()).put("end", s.endTime.toEpochMilli())
                    .put("type", s.exerciseType).put("title", s.title ?: "").put("notes", s.notes ?: "").put("app", s.metadata.dataOrigin.packageName)
                    .put("device", listOfNotNull(s.metadata.device?.manufacturer, s.metadata.device?.model).joinToString(" "))
                putRoute(out, s.exerciseRouteResult)
                putLaps(out, s)
                val granted = c.permissionController.getGrantedPermissions()
                putTotals(c, out, s, granted)
                putSamples(c, out, s, granted)
                call.resolve(out)
            } catch (e: Exception) {
                call.reject("No se pudo leer la actividad: ${e.message}")
            }
        }
    }

    // { id } → abre la ventana de Android para ver el recorrido de esa actividad. always: se permitieron todos.
    @PluginMethod
    fun connectRoute(call: PluginCall) {
        val id = call.getString("id") ?: ""
        if (sdkStatus() != HealthConnectClient.SDK_AVAILABLE || id.isEmpty()) {
            call.reject("Health Connect no está disponible")
            return
        }
        try {
            startActivityForResult(call, ExerciseRouteRequestContract().createIntent(context, id), "routeResult")
        } catch (e: Exception) {
            call.reject("No se pudo pedir el recorrido: ${e.message}")
        }
    }

    @ActivityCallback
    private fun routeResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val route = try { ExerciseRouteRequestContract().parseResult(result.resultCode, result.data) } catch (e: Exception) { null }
        scope.launch {
            try {
                val always = routes in client().permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("route", if (route == null) JSONObject.NULL else routePoints(route)).put("always", always))
            } catch (e: Exception) {
                call.reject("Health Connect no responde: ${e.message}")
            }
        }
    }

    private fun routePoints(route: ExerciseRoute): JSONArray {
        val pts = JSONArray()
        route.route.forEach { p ->
            pts.put(JSONArray().put(p.latitude).put(p.longitude).put(p.altitude?.inMeters ?: JSONObject.NULL).put(p.time.toEpochMilli()))
        }
        return pts
    }

    private fun putRoute(out: JSObject, r: ExerciseRouteResult) {
        when (r) {
            is ExerciseRouteResult.Data -> out.put("routeState", "ok").put("route", routePoints(r.exerciseRoute))
            is ExerciseRouteResult.ConsentRequired -> out.put("routeState", "consent")
            else -> out.put("routeState", "none")
        }
    }

    private fun putLaps(out: JSObject, s: ExerciseSessionRecord) {
        val arr = JSONArray()
        s.laps.forEach { arr.put(JSONArray().put(it.startTime.toEpochMilli()).put(it.endTime.toEpochMilli()).put(it.length?.inMeters ?: 0.0)) }
        out.put("laps", arr)
    }

    // Totales de la actividad: primero solo con los datos de la app que la grabó; lo que no tenga, con los de cualquiera.
    // En una o dos preguntas para todo: Health Connect corta si se le pregunta demasiadas veces seguidas.
    private suspend fun putTotals(c: HealthConnectClient, out: JSObject, s: ExerciseSessionRecord, granted: Set<String>) {
        val ask = mapOf<AggregateMetric<*>, KClass<out Record>>(
            ExerciseSessionRecord.EXERCISE_DURATION_TOTAL to ExerciseSessionRecord::class,
            DistanceRecord.DISTANCE_TOTAL to DistanceRecord::class,
            HeartRateRecord.BPM_AVG to HeartRateRecord::class,
            HeartRateRecord.BPM_MAX to HeartRateRecord::class,
            TotalCaloriesBurnedRecord.ENERGY_TOTAL to TotalCaloriesBurnedRecord::class,
            ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL to ActiveCaloriesBurnedRecord::class,
            ElevationGainedRecord.ELEVATION_GAINED_TOTAL to ElevationGainedRecord::class,
            SpeedRecord.SPEED_MAX to SpeedRecord::class,
            StepsRecord.COUNT_TOTAL to StepsRecord::class,
            StepsCadenceRecord.RATE_AVG to StepsCadenceRecord::class,
        ).filterValues { HealthPermission.getReadPermission(it) in granted }.keys
        val range = TimeRangeFilter.between(s.startTime, s.endTime)
        val own: AggregationResult = c.aggregate(AggregateRequest(ask, range, setOf(s.metadata.dataOrigin)))
        val any: AggregationResult = if (ask.all { it in own }) own else c.aggregate(AggregateRequest(ask, range))
        fun <T : Any> get(m: AggregateMetric<T>): T? = own[m] ?: any[m]
        get(ExerciseSessionRecord.EXERCISE_DURATION_TOTAL)?.let { out.put("activeSec", it.seconds) }
        get(DistanceRecord.DISTANCE_TOTAL)?.let { out.put("distanceM", it.inMeters) }
        get(HeartRateRecord.BPM_AVG)?.let { out.put("avgHr", it) }
        get(HeartRateRecord.BPM_MAX)?.let { out.put("maxHr", it) }
        get(TotalCaloriesBurnedRecord.ENERGY_TOTAL)?.let { out.put("kcal", it.inKilocalories) }
        get(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)?.let { out.put("activeKcal", it.inKilocalories) }
        get(ElevationGainedRecord.ELEVATION_GAINED_TOTAL)?.let { out.put("gainM", it.inMeters) }
        get(SpeedRecord.SPEED_MAX)?.let { out.put("maxSpeed", it.inMetersPerSecond) }
        get(StepsRecord.COUNT_TOTAL)?.let { out.put("steps", it) }
        get(StepsCadenceRecord.RATE_AVG)?.let { out.put("avgCad", it) }
    }

    // Todos los registros de un tipo durante la actividad (de su app; si no hay, de cualquiera), por páginas.
    private suspend fun <T : Record> during(c: HealthConnectClient, s: ExerciseSessionRecord, type: KClass<T>): List<T> {
        for (origin in listOf(setOf(s.metadata.dataOrigin), emptySet<DataOrigin>())) {
            val list = mutableListOf<T>()
            var token: String? = null
            do {
                val page = c.readRecords(ReadRecordsRequest(type, TimeRangeFilter.between(s.startTime, s.endTime), origin, pageSize = 1000, pageToken = token))
                list.addAll(page.records)
                token = page.pageToken
            } while (!token.isNullOrEmpty())
            if (list.isNotEmpty()) return list
        }
        return emptyList()
    }

    private suspend fun putSamples(c: HealthConnectClient, out: JSObject, s: ExerciseSessionRecord, granted: Set<String>) {
        fun can(k: KClass<out Record>) = HealthPermission.getReadPermission(k) in granted
        val hr = JSONArray()
        val speed = JSONArray()
        val cad = JSONArray()
        val dist = JSONArray()
        if (can(HeartRateRecord::class)) during(c, s, HeartRateRecord::class).forEach { r ->
            r.samples.forEach { hr.put(JSONArray().put(it.time.toEpochMilli()).put(it.beatsPerMinute)) }
        }
        if (can(SpeedRecord::class)) during(c, s, SpeedRecord::class).forEach { r ->
            r.samples.forEach { speed.put(JSONArray().put(it.time.toEpochMilli()).put(it.speed.inMetersPerSecond)) }
        }
        if (can(StepsRecord::class)) during(c, s, StepsCadenceRecord::class).forEach { r ->
            r.samples.forEach { cad.put(JSONArray().put(it.time.toEpochMilli()).put(it.rate)) }
        }
        if (can(DistanceRecord::class)) during(c, s, DistanceRecord::class).forEach {
            dist.put(JSONArray().put(it.startTime.toEpochMilli()).put(it.endTime.toEpochMilli()).put(it.distance.inMeters))
        }
        out.put("hr", hr).put("speed", speed).put("cad", cad).put("dist", dist)
    }
}
