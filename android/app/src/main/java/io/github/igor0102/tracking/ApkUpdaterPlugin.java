package io.github.igor0102.tracking;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * v3.11.0 · Actualizar la app desde «Buscar actualizaciones»: descarga el APK de las publicaciones de GitHub de
 * Tracking (solo de ahí), comprueba que es de esta app y abre la pantalla de instalar de Android, donde el usuario
 * toca «Actualizar» (Android no deja saltar ese paso en apps que no vienen de Google Play).
 * Eventos: «progress» { loaded, total } mientras descarga.
 */
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {
    private static final String ALLOWED = "https://github.com/igor-0102/tracking/releases/";
    private volatile boolean busy = false;

    /** ¿Puede esta app pedir instalar APKs? (Android 8+ lo pregunta una vez: «instalar apps de esta fuente»). */
    @PluginMethod
    public void canInstall(PluginCall call) {
        call.resolve(new JSObject().put("allowed", allowed()));
    }

    private boolean allowed() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** Abre el ajuste de Android para permitir instalar desde Tracking y, al volver, dice si se permitió. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < 26) {
            call.resolve(new JSObject().put("allowed", true));
            return;
        }
        Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
        startActivityForResult(call, i, "settingsResult");
    }

    @ActivityCallback
    private void settingsResult(PluginCall call, ActivityResult result) {
        if (call != null) call.resolve(new JSObject().put("allowed", allowed()));
    }

    /** Descarga el APK de `url` y abre el instalador. */
    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith(ALLOWED) || !url.endsWith(".apk")) {
            call.reject("Dirección de descarga no permitida");
            return;
        }
        if (busy) {
            call.reject("Ya se está descargando");
            return;
        }
        busy = true;
        new Thread(() -> {
            try {
                File apk = download(url);
                checkPackage(apk);
                openInstaller(apk);
                call.resolve(new JSObject().put("started", true));
            } catch (Exception e) {
                Log.w("ApkUpdater", "No se pudo actualizar: " + e.getMessage());
                call.reject("No se pudo descargar la actualización: " + e.getMessage());
            } finally {
                busy = false;
            }
        }).start();
    }

    private File download(String url) throws IOException {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("sin espacio para la descarga");
        File out = new File(dir, "Tracking.apk");
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setInstanceFollowRedirects(true);
        con.setConnectTimeout(20000);
        con.setReadTimeout(30000);
        try {
            if (con.getResponseCode() != 200) throw new IOException("respuesta " + con.getResponseCode());
            long total = con.getContentLengthLong(), loaded = 0, lastSent = 0;
            byte[] buf = new byte[64 * 1024];
            try (InputStream in = con.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                for (int n; (n = in.read(buf)) > 0; ) {
                    fo.write(buf, 0, n);
                    loaded += n;
                    if (loaded - lastSent > 256 * 1024 || loaded == total) {
                        lastSent = loaded;
                        notifyListeners("progress", new JSObject().put("loaded", loaded).put("total", total));
                    }
                }
            }
            if (total > 0 && loaded != total) throw new IOException("descarga incompleta");
        } finally {
            con.disconnect();
        }
        return out;
    }

    // Que el archivo sea un APK de Tracking (y no otra cosa) antes de pasarlo al instalador.
    private void checkPackage(File apk) throws IOException {
        PackageInfo info = getContext().getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
        if (info == null || !getContext().getPackageName().equals(info.packageName)) throw new IOException("el archivo no es de Tracking");
    }

    private void openInstaller(File apk) {
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
    }
}
