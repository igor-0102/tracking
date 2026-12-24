# Reglas propias para reducir el APK (minifyEnabled en build.gradle).
# Capacitor, Health Connect, WorkManager y Kotlin traen las suyas dentro. Los complementos de la app (TrackingNativePlugin,
# HealthBridgePlugin…) extienden com.getcapacitor.Plugin y las de Capacitor ya los conservan enteros.

# Líneas del código en los errores, para poder leerlos.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# En Android 13 y anteriores Health Connect es una app aparte: se le mandan estas clases y las busca por su nombre.
-keepnames class androidx.health.platform.client.** implements android.os.Parcelable
