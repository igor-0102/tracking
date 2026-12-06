package io.github.igor0102.tracking;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Graba el GPS con la pantalla apagada: servicio en primer plano (con notificación) que guarda los puntos
 * en memoria. La web los recoge al volver (GpsBridge.points) y los mezcla con los que ya tenía.
 */
public class GpsService extends Service implements LocationListener {
    static final String CHANNEL = "gps";
    static final int NOTIF_ID = 4202;
    private static final List<double[]> POINTS = new ArrayList<>();   // [lat, lon, ele (NaN), t (ms), precisión]
    private static boolean running = false;

    static synchronized void clear() { POINTS.clear(); }
    static boolean isRunning() { return running; }

    // Puntos con tiempo mayor que «since» (ms), como JSON [[lat, lon, ele|null, t, acc], …].
    static synchronized JSONArray since(long since) throws JSONException {
        JSONArray out = new JSONArray();
        for (double[] p : POINTS) {
            if (p[3] <= since) continue;
            JSONArray a = new JSONArray();
            a.put(p[0]); a.put(p[1]); if (Double.isNaN(p[2])) a.put(JSONObject.NULL); else a.put(p[2]); a.put((long) p[3]); a.put(p[4]);
            out.put(a);
        }
        return out;
    }

    private static synchronized void add(Location l) {
        POINTS.add(new double[] { l.getLatitude(), l.getLongitude(), l.hasAltitude() ? l.getAltitude() : Double.NaN, l.getTime(), l.hasAccuracy() ? l.getAccuracy() : 999 });
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @SuppressLint("MissingPermission")
    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        createChannel(this);
        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "Grabando actividad";
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Notification n = b.setSmallIcon(R.drawable.ic_stat_tracking).setContentTitle(title)
            .setContentText("El GPS sigue grabando aunque apagues la pantalla")
            .setOngoing(true).setUsesChronometer(true).setWhen(System.currentTimeMillis()).setColor(0xFF7AA2FF)
            .setContentIntent(TrackingNativePlugin.openApp(this, null, 20)).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        else startForeground(NOTIF_ID, n);
        if (!running) {
            LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            try {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, Looper.getMainLooper());
                running = true;
            } catch (SecurityException | IllegalArgumentException e) {
                android.util.Log.w("GpsService", "No se pudo empezar el GPS", e);
                stopSelf();
            }
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        ((LocationManager) getSystemService(Context.LOCATION_SERVICE)).removeUpdates(this);
        running = false;
        super.onDestroy();
    }

    static void createChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Actividad con GPS", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Aviso mientras se graba una carrera o una ruta");
        ch.setShowBadge(false);
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    @Override public void onLocationChanged(Location l) { add(l); }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
}
