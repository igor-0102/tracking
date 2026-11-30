package io.github.igor0102.tracking;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;

/** Widget de la pantalla de inicio: un botón «＋ Añadir peso» que abre la app en la ventana de añadir peso. */
public class WeightWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, views(context));
    }

    static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_weight);
        v.setOnClickPendingIntent(R.id.w_add, TrackingNativePlugin.openApp(c, "add-weight", 21));
        return v;
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, WeightWidget.class));
        for (int id : ids) m.updateAppWidget(id, views(c));
    }
}
