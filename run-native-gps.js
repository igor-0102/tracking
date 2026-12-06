/* Tracking · GPS con la pantalla apagada en la app Android (plugin GpsBridge + GpsService, servicio en primer plano).
   Mientras se graba, el móvil guarda los puntos aunque la pantalla esté apagada; al volver a la app
   se recogen los que faltan y pasan por los mismos filtros que los del navegador. */
'use strict';

window.RunNativeGps = (() => {
  const P = 'GpsBridge';
  const available = () => typeof hasPlugin === 'function' && hasPlugin(P);
  let on = false;

  function start() {
    if (!available() || on) return;
    on = true;
    nativeCall(P, 'start', { title: 'Grabando actividad' }).catch(error => { on = false; console.warn('GPS nativo:', error); });
  }
  function stop() {
    if (!on) return;
    on = false;
    nativeCall(P, 'stop').catch(error => console.warn('GPS nativo:', error));
  }
  // Punto del servicio [lat, lon, ele|null, t, acc] → objeto como el de navigator.geolocation.
  const toPosition = a => ({ timestamp: a[3], coords: { latitude: a[0], longitude: a[1], altitude: Number.isFinite(a[2]) ? a[2] : null, accuracy: a[4] } });

  // Trae los puntos posteriores al último guardado y los pasa a onPosition, en orden.
  async function catchUp(st, onPosition) {
    if (!on || !st || !st.running) return;
    const last = st.segments.flat().reduce((m, p) => Math.max(m, p.t || 0), st.resumedAt || 0);
    try {
      const r = await nativeCall(P, 'points', { since: last });
      for (const a of (r && r.points) || []) if (Array.isArray(a) && a[3] > last) onPosition(toPosition(a));
    } catch (error) { console.warn('No se pudieron traer los puntos del GPS nativo:', error); }
  }
  const notice = () => available()
    ? 'Puedes apagar la pantalla: el móvil sigue grabando el GPS (verás un aviso fijo mientras tanto).'
    : 'Deja la pantalla encendida: con la pantalla apagada el navegador deja de recibir el GPS. Para grabar con la pantalla apagada, usa la app de Android.';
  return { available, start, stop, catchUp, notice, toPosition };
})();
