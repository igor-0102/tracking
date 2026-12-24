package io.github.igor0102.tracking;

import android.app.backup.BackupAgent;
import android.app.backup.BackupDataInput;
import android.app.backup.BackupDataOutput;
import android.app.backup.FullBackupDataOutput;
import android.os.Build;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;

/**
 * v3.16.0 · Qué va en la copia de la cuenta de Google. Tiene un tope (25 MB) y, si la app se pasa, Android no guarda nada.
 * Si cabe, va todo menos lo que la app vuelve a bajar sola (res/xml/copia_datos.xml). Si no cabe (muchas fotos de progreso),
 * va solo la copia automática: pesos, entrenos, carreras, dieta y ajustes. En un móvil nuevo la app la encuentra y ofrece
 * recuperarla (offerAutoRestore en backup.js). Al pasar los datos de un móvil a otro no hay tope.
 */
public class GoogleBackup extends BackupAgent {
    private static final long DEFAULT_QUOTA = 25L * 1024 * 1024;
    // Carpetas que no van en la copia: las que Android se salta siempre y las de copia_datos.xml.
    private static final List<String> SKIPPED = Arrays.asList("cache", "code_cache", "no_backup", "lib", "Service Worker", "GPUCache");

    @Override
    public void onFullBackup(FullBackupDataOutput data) throws IOException {
        if (toAnotherPhone(data) || size(getDataDir()) < quota(data) * 0.9) {
            super.onFullBackup(data);
            return;
        }
        File auto = new File(getFilesDir(), "tracking-auto.json");
        if (auto.isFile()) fullBackupFile(auto, data);
    }

    private static boolean toAnotherPhone(FullBackupDataOutput data) {
        return Build.VERSION.SDK_INT >= 28 && (data.getTransportFlags() & FLAG_DEVICE_TO_DEVICE_TRANSFER) != 0;
    }

    private static long quota(FullBackupDataOutput data) {
        return Build.VERSION.SDK_INT >= 26 && data.getQuota() > 0 ? data.getQuota() : DEFAULT_QUOTA;
    }

    private static long size(File file) {
        if (SKIPPED.contains(file.getName())) return 0;
        File[] inside = file.listFiles();
        if (inside == null) return file.length();
        long total = 0;
        for (File f : inside) total += size(f);
        return total;
    }

    // Solo para copias por partes (key/value), que esta app no usa.
    @Override
    public void onBackup(ParcelFileDescriptor oldState, BackupDataOutput data, ParcelFileDescriptor newState) { }

    @Override
    public void onRestore(BackupDataInput data, int appVersionCode, ParcelFileDescriptor newState) { }
}
