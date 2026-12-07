package io.github.igor0102.tracking

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.RectF
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate

/**
 * Widget grande de pasos (v3.13.0, 4×2): velocímetro de hoy (el mismo dibujo que StepsWidget) y barras de la semana
 * de lunes a domingo con la línea del objetivo; verde el día que se cumple, azul hoy. Usa las preferencias de
 * StepsWidget («days»: fecha → pasos, lo manda la app con widgetSync y se suma hoy con cada lectura). Se actualiza
 * cuando lo hace el pequeño (StepsWidget.updateAll) y con el mismo trabajo en segundo plano.
 */
class StepsWeekWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val v = views(context)
        for (id in ids) manager.updateAppWidget(id, v)
        StepsWidget.schedule(context)
    }

    override fun onEnabled(context: Context) {
        StepsWidget.schedule(context)
        StepsWidgetWorker.runNow(context)
    }

    companion object {
        private val LETTERS = arrayOf("L", "M", "X", "J", "V", "S", "D")
        private const val KEEP_DAYS = 14L

        private fun ids(c: Context): IntArray =
            AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, StepsWeekWidget::class.java))

        fun has(c: Context): Boolean = ids(c).isNotEmpty()

        fun updateAll(c: Context) {
            val list = ids(c)
            if (list.isEmpty()) return
            val v = views(c)
            for (id in list) AppWidgetManager.getInstance(c).updateAppWidget(id, v)
        }

        /** Junta los días guardados con los que manda la app y los pasos de hoy; guarda solo las 2 últimas semanas. */
        fun mergeDays(saved: String?, incoming: JSONObject?, today: String, todayCount: Long): String {
            val out = try { JSONObject(saved ?: "{}") } catch (e: Exception) { JSONObject() }
            incoming?.keys()?.forEach { k -> out.put(k, incoming.optLong(k, 0)) }
            out.put(today, todayCount)
            val oldest = LocalDate.parse(today).minusDays(KEEP_DAYS).toString()
            out.keys().asSequence().toList().filter { it < oldest }.forEach { out.remove(it) }
            return out.toString()
        }

        fun views(c: Context): RemoteViews {
            val p = c.getSharedPreferences(StepsWidget.PREFS, Context.MODE_PRIVATE)
            val todayDate = LocalDate.now()
            val isToday = p.getString("date", "") == todayDate.toString()
            val count = if (isToday) p.getLong("count", 0) else 0L
            val goal = p.getInt("goal", 10000)
            val kcal = Math.round(count * 0.04 * (p.getFloat("kg", 70f) / 70.0))
            val days = try { JSONObject(p.getString("days", null) ?: "{}") } catch (e: Exception) { JSONObject() }
            val monday = todayDate.with(DayOfWeek.MONDAY)
            val week = LongArray(7) { i ->
                val d = monday.plusDays(i.toLong())
                if (d == todayDate) count else days.optLong(d.toString(), 0)
            }
            val todayIdx = todayDate.dayOfWeek.value - 1
            val v = RemoteViews(c.packageName, R.layout.widget_steps_week)
            val sub = "🔥 ${StepsWidget.fmt(kcal)} kcal · ${Math.round(count * 100.0 / goal)} %"
            val time = StepsWidget.timeText(p, isToday)
            v.setImageViewBitmap(R.id.wsw_gauge, StepsWidget.gauge(count.toFloat() / goal, StepsWidget.fmt(count), sub, time))
            v.setContentDescription(R.id.wsw_gauge, "${StepsWidget.fmt(count)} pasos hoy, ${StepsWidget.fmt(kcal)} kcal. $time")
            v.setImageViewBitmap(R.id.wsw_bars, bars(week, todayIdx, goal))
            val total = week.sum()
            v.setContentDescription(R.id.wsw_bars, "Esta semana: ${StepsWidget.fmt(total)} pasos, ${week.count { it >= goal }} días con el objetivo")
            v.setOnClickPendingIntent(R.id.wsw_root, TrackingNativePlugin.openApp(c, "steps", 25))
            v.setImageViewBitmap(R.id.wsw_refresh, StepsWidget.refreshIcon())
            v.setOnClickPendingIntent(R.id.wsw_refresh, StepsWidget.refreshIntent(c, p.getBoolean("bg", false)))
            return v
        }

        // Medidas del dibujo de barras (unidades; ×3 px para que se vea nítido).
        private const val B_W = 240f
        private const val B_H = 170f
        private const val B_TOP = 26f     // sitio para «Esta semana» y el total
        private const val B_BOTTOM = 22f  // sitio para las letras de los días

        /** Barras de lunes a domingo: gris los días por venir, verde si se cumple el objetivo, azul hoy, blanco el resto. */
        fun bars(week: LongArray, today: Int, goal: Int): Bitmap {
            val k = 3f
            val bmp = Bitmap.createBitmap((B_W * k).toInt(), (B_H * k).toInt(), Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            cv.scale(k, k)
            val t = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textSize = 15f; typeface = android.graphics.Typeface.DEFAULT_BOLD }
            cv.drawText("Esta semana", 4f, 16f, t)
            t.typeface = android.graphics.Typeface.DEFAULT; t.textSize = 13f; t.color = Color.argb(179, 255, 255, 255); t.textAlign = Paint.Align.RIGHT
            cv.drawText("${StepsWidget.fmt(week.sum())} pasos", B_W - 4f, 16f, t)
            val max = maxOf(goal.toLong(), week.maxOrNull() ?: 0L).toFloat() * 1.08f
            val chartH = B_H - B_TOP - B_BOTTOM
            val slot = B_W / 7f
            val barW = slot * 0.56f
            val fill = Paint(Paint.ANTI_ALIAS_FLAG)
            t.textAlign = Paint.Align.CENTER
            for (i in 0 until 7) {
                val cx = slot * i + slot / 2
                val future = i > today
                val n = week[i]
                fill.color = when {
                    future -> Color.argb(40, 255, 255, 255)
                    n >= goal -> Color.rgb(63, 209, 142)
                    i == today -> Color.rgb(34, 195, 230)
                    else -> Color.argb(150, 255, 255, 255)
                }
                val h = if (future || n <= 0) 4f else maxOf(4f, chartH * n / max)
                val bottom = B_TOP + chartH
                cv.drawRoundRect(RectF(cx - barW / 2, bottom - h, cx + barW / 2, bottom), 5f, 5f, fill)
                t.color = if (i == today) Color.WHITE else Color.argb(153, 255, 255, 255)
                t.typeface = if (i == today) android.graphics.Typeface.DEFAULT_BOLD else android.graphics.Typeface.DEFAULT
                cv.drawText(LETTERS[i], cx, B_H - 5f, t)
            }
            val gy = B_TOP + chartH - chartH * goal / max
            val dash = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 1.5f; color = Color.argb(150, 255, 255, 255); pathEffect = DashPathEffect(floatArrayOf(5f, 4f), 0f)
            }
            cv.drawLine(2f, gy, B_W - 2f, gy, dash)
            return bmp
        }
    }
}
