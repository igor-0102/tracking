package io.github.igor0102.tracking;

import android.Manifest;
import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Puente de la web con GpsService: start, stop, points (desde un momento) y estado. */
@CapacitorPlugin(
    name = "GpsBridge",
    permissions = {
        @Permission(strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, alias = "location"),
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications")
    }
)
public class GpsBridgePlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAliases(new String[] { "location", "notifications" }, call, "permsCallback");
            return;
        }
        launch(call);
    }

    @PermissionCallback
    private void permsCallback(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) { call.reject("Sin permiso de ubicación"); return; }
        launch(call);
    }

    private void launch(PluginCall call) {
        GpsService.clear();
        Intent i = new Intent(getContext(), GpsService.class).putExtra("title", call.getString("title", "Grabando actividad"));
        if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i); else getContext().startService(i);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), GpsService.class));
        call.resolve();
    }

    @PluginMethod
    public void points(PluginCall call) {
        try {
            JSObject r = new JSObject();
            r.put("points", GpsService.since(call.getDouble("since", 0.0).longValue()));
            r.put("running", GpsService.isRunning());
            call.resolve(r);
        } catch (Exception e) {
            call.reject("No se pudieron leer los puntos: " + e.getMessage());
        }
    }
}
