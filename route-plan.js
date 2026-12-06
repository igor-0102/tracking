/* Tracking · rutas para correr (C21). Lógica pura: distancia, desnivel, tiempo previsto, ida y vuelta y
   cuánto te has salido de la ruta. Un punto es { lat, lon, ele? }. Usa Geo (geo.js). */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./geo.js') : root.Geo);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RoutePlan = api;
})(typeof self !== 'undefined' ? self : globalThis, function (Geo) {
  'use strict';

  const OFF_ROUTE_M = 50, BACK_ON_M = 30;

  /* Ida y vuelta: los mismos puntos al revés (sin repetir el punto de giro). */
  const outAndBack = pts => (pts.length < 2 ? pts.slice() : [...pts, ...pts.slice(0, -1).reverse()]);

  /* Resumen: km, desnivel (solo si todos los puntos tienen altitud) y tiempo previsto con tu ritmo (s/km). */
  function summary(pts, paceSecPerKm = null) {
    let m = 0;
    for (let i = 1; i < pts.length; i++) m += Geo.distanceMeters(pts[i - 1], pts[i]);
    const km = Math.round(m / 10) / 100;
    const withEle = pts.length > 1 && pts.every(p => Number.isFinite(p.ele));
    const e = withEle ? Geo.elevationChanges(pts) : null;
    return { km, gainM: e ? Math.round(e.gainM) : null, lossM: e ? Math.round(e.lossM) : null,
      estSec: paceSecPerKm > 0 && km > 0 ? Math.round(km * paceSecPerKm) : null };
  }

  /* Distancia en metros de un punto al tramo a-b (proyección plana local, suficiente para unos km). */
  function toSegment(p, a, b) {
    const k = Math.cos(p.lat * Math.PI / 180) * 111320, kl = 110540;
    const ax = (a.lon - p.lon) * k, ay = (a.lat - p.lat) * kl, bx = (b.lon - p.lon) * k, by = (b.lat - p.lat) * kl;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy);
  }
  /* Distancia mínima de la posición a la ruta. */
  function distanceToRoute(p, pts) {
    if (!pts.length) return Infinity;
    if (pts.length === 1) return Geo.distanceMeters(p, pts[0]);
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) best = Math.min(best, toSegment(p, pts[i - 1], pts[i]));
    return best;
  }
  /* ¿Fuera de la ruta? Con margen para no avisar una y otra vez en el borde: sale a 50 m y vuelve a 30 m. */
  function offRoute(p, pts, wasOff = false) {
    const d = distanceToRoute(p, pts);
    return wasOff ? d > BACK_ON_M : d > OFF_ROUTE_M;
  }

  return { outAndBack, summary, distanceToRoute, offRoute, OFF_ROUTE_M };
});
