package io.github.igor0102.tracking

import android.appwidget.AppWidgetManager
import android.app.PendingIntent
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.widget.RemoteViews
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Widget de pasos (v3.7.0): velocímetro pequeño, pasos de hoy y kcal aproximadas. Tocarlo abre la página de pasos.
 * Se actualiza solo cada ~30 min con StepsWidgetWorker (lee Health Connect en segundo plano si hay permiso) y cada vez
 * que la app trae pasos (HealthBridge.widgetSync). Los datos viven en las preferencias «steps_widget».
 * v3.9.0: botón ⟳ arriba a la derecha. Con el permiso «en segundo plano» lee los pasos sin abrir nada; sin él abre
 * la app, que los trae al abrirse. Debajo de las kcal, la hora de la última lectura. Dentro del mismo día los pasos
 * nunca bajan (una lectura vieja no pisa una más nueva).
 * v3.13.0: guarda también los pasos de los últimos días («days», JSON fecha → pasos) para el widget grande de la
 * semana (StepsWeekWidget), que se repinta junto a este.
 */
class StepsWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        for (id in ids) manager.updateAppWidget(id, views(context))
        schedule(context)
    }

    override fun onEnabled(context: Context) {
        schedule(context)
        StepsWidgetWorker.runNow(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action != ACTION_REFRESH) return
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("busy", true).apply()
        updateAll(context)
        StepsWidgetWorker.runNow(context)
    }

    override fun onDisabled(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK)
    }

    companion object {
        const val PREFS = "steps_widget"
        private const val WORK = "steps-widget"
        private const val SWEEP = 240f
        const val ACTION_REFRESH = "io.github.igor0102.tracking.STEPS_REFRESH"

        fun schedule(c: Context) {
            val req = PeriodicWorkRequestBuilder<StepsWidgetWorker>(30, TimeUnit.MINUTES).build()
            WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
        }

        fun hasWidgets(c: Context): Boolean =
            AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, StepsWidget::class.java)).isNotEmpty() || StepsWeekWidget.has(c)

        /** Guarda los pasos de hoy (y, si llegan, el objetivo y el peso) y repinta los widgets.
         *  En el mismo día no baja: si llega una cifra menor (lectura vieja), se queda la que había. */
        fun save(c: Context, count: Long, goal: Int? = null, kg: Double? = null, days: org.json.JSONObject? = null) {
            val p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val today = LocalDate.now().toString()
            val e = p.edit().putBoolean("busy", false)
            if (p.getString("date", "") != today || count >= p.getLong("count", 0)) {
                e.putLong("count", count).putString("date", today).putLong("at", System.currentTimeMillis())
            }
            if (goal != null && goal >= 1000) e.putInt("goal", goal)
            if (kg != null && kg in 25.0..400.0) e.putFloat("kg", kg.toFloat())
            e.putString("days", StepsWeekWidget.mergeDays(p.getString("days", null), days, today, if (p.getString("date", "") != today) count else maxOf(count, p.getLong("count", 0))))
            e.apply()
            updateAll(c)
        }

        /** Apunta si hay permiso para leer en segundo plano: decide qué hace el botón ⟳. */
        fun setBackground(c: Context, ok: Boolean) {
            val p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            if (p.contains("bg") && p.getBoolean("bg", false) == ok) return
            p.edit().putBoolean("bg", ok).apply()
            updateAll(c)
        }

        /** Termina el giro del botón ⟳ aunque no se haya podido leer nada. */
        fun done(c: Context) {
            c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("busy", false).apply()
            updateAll(c)
        }

        fun updateAll(c: Context) {
            StepsWeekWidget.updateAll(c)
            val m = AppWidgetManager.getInstance(c)
            val ids = m.getAppWidgetIds(ComponentName(c, StepsWidget::class.java))
            if (ids.isEmpty()) return
            val v = views(c)
            for (id in ids) m.updateAppWidget(id, v)
        }

        fun fmt(n: Long): String = String.format(Locale.GERMANY, "%,d", n)   // 7342 → «7.342»

        fun views(c: Context): RemoteViews {
            val p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val today = p.getString("date", "") == LocalDate.now().toString()
            val count = if (today) p.getLong("count", 0) else 0L
            val goal = p.getInt("goal", 10000)
            val kcal = Math.round(count * 0.04 * (p.getFloat("kg", 70f) / 70.0))
            val v = RemoteViews(c.packageName, R.layout.widget_steps)
            val sub = "🔥 ${fmt(kcal)} kcal · ${Math.round(count * 100.0 / goal)} %"
            val time = timeText(p, today)
            v.setImageViewBitmap(R.id.ws_gauge, gauge(count.toFloat() / goal, fmt(count), sub, time))
            v.setContentDescription(R.id.ws_gauge, "${fmt(count)} pasos hoy, ${fmt(kcal)} kcal. $time")
            v.setOnClickPendingIntent(R.id.ws_root, TrackingNativePlugin.openApp(c, "steps", 22))
            v.setImageViewBitmap(R.id.ws_refresh, refreshIcon())
            v.setOnClickPendingIntent(R.id.ws_refresh, refreshIntent(c, p.getBoolean("bg", false)))
            return v
        }

        // «Actualizando…», «a las 10:42» o nada si aún no hay lectura de hoy.
        fun timeText(p: android.content.SharedPreferences, today: Boolean): String {
            if (p.getBoolean("busy", false)) return "Actualizando…"
            val at = p.getLong("at", 0L)
            return if (today && at > 0) "a las " + SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(at)) else ""
        }

        // Con permiso «en segundo plano»: aviso al propio widget, que lee los pasos sin abrir nada. Sin él: abre la app.
        fun refreshIntent(c: Context, background: Boolean): PendingIntent {
            if (!background) return TrackingNativePlugin.openApp(c, "steps", 23)
            val i = Intent(c, StepsWidget::class.java).setAction(ACTION_REFRESH)
            return PendingIntent.getBroadcast(c, 24, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        }

        /** Botón ⟳ dibujado: círculo claro y flecha circular blanca con su punta. */
        fun refreshIcon(): Bitmap {
            val size = 96
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(70, 255, 255, 255) }
            cv.drawCircle(size / 2f, size / 2f, size / 2f, fill)
            val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 8f; strokeCap = Paint.Cap.ROUND; color = Color.WHITE
            }
            val r = 24f
            val box = RectF(size / 2f - r, size / 2f - r, size / 2f + r, size / 2f + r)
            cv.drawArc(box, -60f, 290f, false, line)
            // Punta de la flecha al final del arco (arriba a la izquierda), apuntando en el sentido del giro.
            val e = Math.toRadians(230.0)
            val px = size / 2f + r * Math.cos(e).toFloat(); val py = size / 2f + r * Math.sin(e).toFloat()
            val tx = -Math.sin(e).toFloat(); val ty = Math.cos(e).toFloat()     // tangente (giro horario)
            val head = android.graphics.Path().apply {
                moveTo(px + tx * 14f, py + ty * 14f)
                lineTo(px - tx * 4f + ty * 12f, py - ty * 4f - tx * 12f)
                lineTo(px - tx * 4f - ty * 12f, py - ty * 4f + tx * 12f); close()
            }
            cv.drawPath(head, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE })
            return bmp
        }

        /** Velocímetro como el de Inicio: arco de 240° gris y azul (o verde al cumplir) hasta el %, con los textos dentro.
         *  v3.12.0: arco y textos van en el mismo dibujo, recortado a lo que ocupan. Así crecen juntos con el widget y
         *  quedan centrados: el número en el centro del arco y las kcal entre sus dos puntas. Antes el arco iba en un
         *  cuadrado con un hueco vacío abajo (salía subido) y los textos, de tamaño fijo, iban aparte. */
        fun gauge(frac: Float, count: String, sub: String, time: String): Bitmap {
            val k = 3f                                           // resolución: 3 px por unidad para que el texto sea nítido
            val bmp = Bitmap.createBitmap((G_W * k).toInt(), (G_H * k).toInt(), Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            cv.scale(k, k)
            drawArcs(cv, frac)
            val t = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER; color = Color.WHITE }
            val cx = G_W / 2
            t.typeface = android.graphics.Typeface.DEFAULT_BOLD
            fitText(t, count, 42f, G_R * 1.5f)
            cv.drawText(count, cx, G_CY + 8f, t)
            t.typeface = android.graphics.Typeface.DEFAULT
            t.textSize = 15f; t.color = Color.argb(179, 255, 255, 255)
            cv.drawText("pasos", cx, G_CY + 30f, t)
            fitText(t, sub, 16f, G_W - 8f); t.color = Color.argb(230, 255, 255, 255)
            cv.drawText(sub, cx, G_CY + 60f, t)
            t.textSize = 13f; t.color = Color.argb(153, 255, 255, 255)
            if (time.isNotEmpty()) cv.drawText(time, cx, G_CY + 80f, t)
            return bmp
        }

        // Reduce el tamaño de letra si el texto no cabe en el ancho dado.
        fun fitText(p: Paint, s: String, size: Float, max: Float) {
            p.textSize = size
            val w = p.measureText(s)
            if (w > max) p.textSize = size * max / w
        }

        private fun drawArcs(cv: Canvas, frac: Float) {
            val box = RectF(G_STROKE / 2, G_STROKE / 2, G_STROKE / 2 + 2 * G_R, G_STROKE / 2 + 2 * G_R)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = G_STROKE; strokeCap = Paint.Cap.ROUND }
            paint.color = Color.argb(70, 255, 255, 255)
            cv.drawArc(box, 150f, SWEEP, false, paint)
            val f = frac.coerceIn(0f, 1f)
            if (f <= 0f) return
            paint.color = if (f >= 1f) Color.rgb(63, 209, 142) else Color.rgb(34, 195, 230)
            cv.drawArc(box, 150f, SWEEP * f, false, paint)
        }

        // Medidas del dibujo (en unidades; se multiplican por k): radio, grosor, centro del arco, ancho y alto total.
        private const val G_R = 84f
        private const val G_STROKE = 22f
        private const val G_CY = G_STROKE / 2 + G_R
        private const val G_W = 2 * G_R + G_STROKE
        private const val G_H = G_CY + 86f
    }
}
