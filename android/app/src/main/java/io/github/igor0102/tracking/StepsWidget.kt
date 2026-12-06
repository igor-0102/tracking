package io.github.igor0102.tracking

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.widget.RemoteViews
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.time.LocalDate
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Widget de pasos (v3.7.0): velocímetro pequeño, pasos de hoy y kcal aproximadas. Tocarlo abre la página de pasos.
 * Se actualiza solo cada ~30 min con StepsWidgetWorker (lee Health Connect en segundo plano si hay permiso) y cada vez
 * que la app trae pasos (HealthBridge.widgetSync). Los datos viven en las preferencias «steps_widget».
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

    override fun onDisabled(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK)
    }

    companion object {
        const val PREFS = "steps_widget"
        private const val WORK = "steps-widget"
        private const val SWEEP = 240f

        fun schedule(c: Context) {
            val req = PeriodicWorkRequestBuilder<StepsWidgetWorker>(30, TimeUnit.MINUTES).build()
            WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
        }

        fun hasWidgets(c: Context): Boolean =
            AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, StepsWidget::class.java)).isNotEmpty()

        /** Guarda los pasos de hoy (y, si llegan, el objetivo y el peso) y repinta los widgets. */
        fun save(c: Context, count: Long, goal: Int? = null, kg: Double? = null) {
            val e = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putLong("count", count).putString("date", LocalDate.now().toString()).putLong("at", System.currentTimeMillis())
            if (goal != null && goal >= 1000) e.putInt("goal", goal)
            if (kg != null && kg in 25.0..400.0) e.putFloat("kg", kg.toFloat())
            e.apply()
            updateAll(c)
        }

        fun updateAll(c: Context) {
            val m = AppWidgetManager.getInstance(c)
            val ids = m.getAppWidgetIds(ComponentName(c, StepsWidget::class.java))
            if (ids.isEmpty()) return
            val v = views(c)
            for (id in ids) m.updateAppWidget(id, v)
        }

        private fun fmt(n: Long): String = String.format(Locale.GERMANY, "%,d", n)   // 7342 → «7.342»

        fun views(c: Context): RemoteViews {
            val p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val today = p.getString("date", "") == LocalDate.now().toString()
            val count = if (today) p.getLong("count", 0) else 0L
            val goal = p.getInt("goal", 10000)
            val kcal = Math.round(count * 0.04 * (p.getFloat("kg", 70f) / 70.0))
            val v = RemoteViews(c.packageName, R.layout.widget_steps)
            v.setImageViewBitmap(R.id.ws_gauge, gauge(count.toFloat() / goal))
            v.setTextViewText(R.id.ws_count, fmt(count))
            v.setTextViewText(R.id.ws_sub, "🔥 ${fmt(kcal)} kcal · ${Math.round(count * 100.0 / goal)} %")
            v.setOnClickPendingIntent(R.id.ws_root, TrackingNativePlugin.openApp(c, "steps", 22))
            return v
        }

        /** Arco de 240° como el velocímetro de Inicio: gris de fondo y azul (o verde al cumplir) hasta el %. */
        private fun gauge(frac: Float): Bitmap {
            val size = 220
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            val stroke = 26f
            val box = RectF(stroke, stroke, size - stroke, size - stroke)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = stroke; strokeCap = Paint.Cap.ROUND }
            paint.color = Color.argb(70, 255, 255, 255)
            cv.drawArc(box, 150f, SWEEP, false, paint)
            val f = frac.coerceIn(0f, 1f)
            if (f > 0f) {
                paint.color = if (f >= 1f) Color.rgb(63, 209, 142) else Color.rgb(34, 195, 230)
                cv.drawArc(box, 150f, SWEEP * f, false, paint)
            }
            return bmp
        }
    }
}
