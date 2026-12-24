package io.github.igor0102.tracking;

import com.getcapacitor.PluginCall;

/**
 * v3.16.0 · Números que manda la web. PluginCall.getDouble da por no enviados los enteros que no caben en 32 bits, como las
 * fechas en milisegundos; aquí se acepta cualquier número. (La web los manda además con decimales, por los APK anteriores.)
 */
final class Numbers {
    private Numbers() { }

    static long asLong(PluginCall call, String name, long def) {
        Object value = call.getData().opt(name);
        return value instanceof Number ? ((Number) value).longValue() : def;
    }
}
