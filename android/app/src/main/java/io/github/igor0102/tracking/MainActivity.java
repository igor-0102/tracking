package io.github.igor0102.tracking;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TrackingNativePlugin.class);
        registerPlugin(PhotoFolderPlugin.class);
        registerPlugin(GpsBridgePlugin.class);
        registerPlugin(HealthBridgePlugin.class);
        registerPlugin(ApkUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        clearOldCache();
        handleAction(getIntent());
    }

    // v3.16.0: hasta ahora la web quedaba guardada dos veces, en la app y en la caché del navegador (unos 12 MB de más). Esa
    // caché se vacía una sola vez. No toca los datos ni lo que la app guarda para abrir sin conexión.
    private void clearOldCache() {
        SharedPreferences prefs = getSharedPreferences("app", MODE_PRIVATE);
        if (bridge == null || prefs.getBoolean("cache316", false)) return;
        bridge.getWebView().clearCache(true);
        prefs.edit().putBoolean("cache316", true).apply();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleAction(intent);
    }

    // El widget y el recordatorio abren la app con una acción (por ejemplo, «add-weight»).
    private void handleAction(Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            SharedFile.receive(this, intent);
            return;
        }
        String action = intent.getStringExtra(TrackingNativePlugin.EXTRA_ACTION);
        if (action == null) return;
        intent.removeExtra(TrackingNativePlugin.EXTRA_ACTION);
        TrackingNativePlugin.onLaunchAction(action);
    }
}
