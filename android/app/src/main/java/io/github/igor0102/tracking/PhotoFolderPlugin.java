package io.github.igor0102.tracking;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Point;
import android.media.ExifInterface;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Carpeta de fotos del móvil (decisión D5): el usuario elige una carpeta con el selector de Android,
 * el permiso se mantiene al reiniciar y la app lee y guarda fotos en ella.
 * Puente para la web: pick, current, unlink, list, thumb, read, save y remove.
 */
@CapacitorPlugin(name = "PhotoFolder")
public class PhotoFolderPlugin extends Plugin {
    private static final String PREFS = "tracking_photo_folder";
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private Uri tree() {
        String s = prefs().getString("tree", null);
        return s == null ? null : Uri.parse(s);
    }

    /* ---------- Elegir, ver y quitar la carpeta ---------- */
    @PluginMethod
    public void pick(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (data == null || data.getData() == null) { call.resolve(folderInfo(null)); return; }
        Uri uri = data.getData();
        ContentResolver cr = getContext().getContentResolver();
        try {
            cr.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException e) {
            call.reject("Android no deja guardar el permiso de esa carpeta: " + e.getMessage());
            return;
        }
        Uri old = tree();
        if (old != null && !old.equals(uri)) releaseQuietly(old);
        prefs().edit().putString("tree", uri.toString()).apply();
        call.resolve(folderInfo(uri));
    }

    @PluginMethod
    public void current(PluginCall call) {
        call.resolve(folderInfo(tree()));
    }

    @PluginMethod
    public void unlink(PluginCall call) {
        Uri t = tree();
        if (t != null) releaseQuietly(t);
        prefs().edit().remove("tree").apply();
        call.resolve(folderInfo(null));
    }

    private void releaseQuietly(Uri uri) {
        try {
            getContext().getContentResolver().releasePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException e) {
            android.util.Log.w("PhotoFolder", "El permiso ya no existía", e);
        }
    }

    private JSObject folderInfo(Uri t) {
        JSObject r = new JSObject();
        r.put("linked", t != null);
        if (t != null) {
            r.put("uri", t.toString());
            String id = DocumentsContract.getTreeDocumentId(t);
            r.put("name", id.contains(":") ? id.substring(id.indexOf(':') + 1) : id);
        }
        return r;
    }

    /* ---------- Listar fotos: { uri, name, date (AAAA-MM-DD), size } ---------- */
    @PluginMethod
    public void list(PluginCall call) {
        Uri t = tree();
        if (t == null) { call.reject("No hay carpeta vinculada"); return; }
        io.execute(() -> {
            try {
                JSArray out = new JSArray();
                Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
                String[] cols = { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED };
                try (Cursor c = getContext().getContentResolver().query(children, cols, null, null, null)) {
                    while (c != null && c.moveToNext()) {
                        String mime = c.getString(2);
                        if (mime == null || !mime.startsWith("image/")) continue;
                        Uri doc = DocumentsContract.buildDocumentUriUsingTree(t, c.getString(0));
                        JSObject o = new JSObject();
                        o.put("uri", doc.toString());
                        o.put("name", c.getString(1));
                        o.put("size", c.getLong(3));
                        o.put("date", photoDate(doc, c.getLong(4)));
                        out.put(o);
                    }
                }
                JSObject r = new JSObject();
                r.put("photos", out);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("No se pudo leer la carpeta: " + e.getMessage());
            }
        });
    }

    // Fecha de la foto: la de la cámara (EXIF) o, si no la tiene, la del archivo.
    private String photoDate(Uri doc, long modified) {
        try (InputStream in = getContext().getContentResolver().openInputStream(doc)) {
            if (in != null) {
                String d = new ExifInterface(in).getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
                if (d != null && d.length() >= 10) return d.substring(0, 10).replace(':', '-');
            }
        } catch (Exception e) {
            android.util.Log.w("PhotoFolder", "Sin EXIF: " + doc, e);
        }
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(modified > 0 ? modified : System.currentTimeMillis()));
    }

    /* ---------- Miniatura (la da el sistema), foto entera, guardar y borrar ---------- */
    @PluginMethod
    public void thumb(PluginCall call) {
        String s = call.getString("uri");
        if (s == null) { call.reject("Falta la foto"); return; }
        io.execute(() -> {
            try {
                Bitmap b = DocumentsContract.getDocumentThumbnail(getContext().getContentResolver(), Uri.parse(s), new Point(320, 320), null);
                if (b == null) { call.reject("Sin miniatura"); return; }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 80, out);
                JSObject r = new JSObject();
                r.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                r.put("mime", "image/jpeg");
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Sin miniatura: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void read(PluginCall call) {
        String s = call.getString("uri");
        if (s == null) { call.reject("Falta la foto"); return; }
        io.execute(() -> {
            try (InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(s))) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[65536];
                int n;
                while (in != null && (n = in.read(buf)) > 0) out.write(buf, 0, n);
                JSObject r = new JSObject();
                r.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                r.put("mime", getContext().getContentResolver().getType(Uri.parse(s)));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("No se pudo leer la foto: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void save(PluginCall call) {
        Uri t = tree();
        String data = call.getString("data"), name = call.getString("name", "foto.jpg"), mime = call.getString("mime", "image/jpeg");
        if (t == null) { call.reject("No hay carpeta vinculada"); return; }
        if (data == null) { call.reject("Falta la foto"); return; }
        io.execute(() -> {
            try {
                Uri parent = DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
                Uri doc = DocumentsContract.createDocument(getContext().getContentResolver(), parent, mime, name);
                if (doc == null) { call.reject("No se pudo crear el archivo"); return; }
                try (OutputStream out = getContext().getContentResolver().openOutputStream(doc)) {
                    if (out != null) out.write(Base64.decode(data, Base64.DEFAULT));
                }
                JSObject r = new JSObject();
                r.put("uri", doc.toString());
                call.resolve(r);
            } catch (Exception e) {
                call.reject("No se pudo guardar la foto en la carpeta: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String s = call.getString("uri");
        if (s == null) { call.reject("Falta la foto"); return; }
        io.execute(() -> {
            try {
                boolean ok = DocumentsContract.deleteDocument(getContext().getContentResolver(), Uri.parse(s));
                JSObject r = new JSObject();
                r.put("removed", ok);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("No se pudo borrar la foto: " + e.getMessage());
            }
        });
    }
}
