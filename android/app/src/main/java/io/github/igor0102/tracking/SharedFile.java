package io.github.igor0102.tracking;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * v3.14.0 · «Compartir → Tracking» desde otra app: un recorrido (GPX/TCX, p. ej. de Samsung Health) o entrenos (CSV).
 * Lee el archivo compartido y avisa a la web, que pregunta antes de importar nada (shared-file.js).
 */
final class SharedFile {
    private static final int MAX_BYTES = 40 * 1024 * 1024;
    private static String name = null;
    private static String text = null;
    private static String error = null;

    private SharedFile() {}

    static void receive(Context c, Intent intent) {
        Uri uri = streamOf(intent);
        // Para que no se repita si Android vuelve a crear la pantalla.
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(Intent.EXTRA_STREAM);
        if (uri == null) return;
        Context app = c.getApplicationContext();
        new Thread(() -> read(app, uri)).start();
    }

    private static Uri streamOf(Intent intent) {
        if (Build.VERSION.SDK_INT >= 33) return intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
        return intent.getParcelableExtra(Intent.EXTRA_STREAM);
    }

    private static void read(Context c, Uri uri) {
        String fileName = "archivo", content = null, problem = null;
        // Solo archivos que otra app comparte a propósito (content://), nunca rutas sueltas ni archivos de Tracking.
        boolean allowed = ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) && uri.getAuthority() != null && !uri.getAuthority().startsWith(c.getPackageName());
        if (!allowed) {
            problem = "No se puede leer ese archivo";
        } else {
            try {
                fileName = nameOf(c, uri);
                content = textOf(c, uri);
            } catch (IOException | RuntimeException e) {
                Log.w("Tracking", "Archivo compartido", e);
                problem = "No se pudo leer el archivo compartido";
            }
        }
        synchronized (SharedFile.class) {
            name = fileName;
            text = content;
            error = problem;
        }
        TrackingNativePlugin.onLaunchAction("file");
    }

    private static String nameOf(Context c, Uri uri) {
        try (Cursor q = c.getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (q != null && q.moveToFirst() && !q.isNull(0)) return q.getString(0);
        }
        return "archivo";
    }

    private static String textOf(Context c, Uri uri) throws IOException {
        try (InputStream in = c.getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IOException("sin contenido");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > MAX_BYTES) throw new IOException("demasiado grande");
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** Lo compartido, una sola vez: { name, text, error }. */
    static synchronized com.getcapacitor.JSObject consume() {
        com.getcapacitor.JSObject r = new com.getcapacitor.JSObject();
        r.put("name", name);
        r.put("text", text);
        r.put("error", error);
        name = null;
        text = null;
        error = null;
        return r;
    }
}
