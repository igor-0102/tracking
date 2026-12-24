/* Tracking · v3.19.0 · miniatura de una actividad para las listas de Correr: el recorrido y, si no hay mapa, la curva del
   pulso. Lógica pura con tests: trazos dentro de un cuadro de 60 × 52 (no usa internet ni carga ningún mapa). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./track-pack.js'), require('./gpx.js'));
  else root.RunThumb = factory(root.TrackPack, root.Gpx);
})(typeof self !== 'undefined' ? self : globalThis, function (TrackPack, Gpx) {
  'use strict';

  const W = 60, H = 52, PAD = 8, POINTS = 70, BARS = 26, SPAN = 24;   // SPAN: ppm; así un pulso estable no parece una montaña
  const ICON = { run: '🏃', walk: '🚶', ride: '🚴', hike: '🥾' };
  const num = v => String(Math.round(v * 100) / 100);
  const path = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${num(x)} ${num(y)}`).join('');
  // Como mucho n elementos repartidos, siempre con el primero y el último.
  const thin = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]));

  /* Recorrido [{ lat, lon }] → { d, start: [x, y], end: [x, y] } centrado y sin deformar, o null si no hay dibujo. max: puntos. */
  function route(points, max = POINTS) {
    const pts = thin((points || []).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon)), max);
    if (pts.length < 2) return null;
    const lats = pts.map(p => p.lat), lons = pts.map(p => p.lon), minLat = Math.min(...lats), minLon = Math.min(...lons);
    const cos = Math.cos(((minLat + Math.max(...lats)) / 2) * Math.PI / 180), w = (Math.max(...lons) - minLon) * cos, h = Math.max(...lats) - minLat;
    if (!(w > 0) && !(h > 0)) return null;
    const k = Math.min((W - 2 * PAD) / (w || 1e-9), (H - 2 * PAD) / (h || 1e-9)), ox = (W - w * k) / 2, oy = (H - h * k) / 2;
    const xy = pts.map(p => [ox + (p.lon - minLon) * cos * k, H - oy - (p.lat - minLat) * k]);
    return { d: path(xy), start: xy[0], end: xy[xy.length - 1] };
  }

  /* Pulso [[segundo, ppm]] → trazo de medias, o '' si hay pocos datos. */
  function pulse(rows) {
    const v = (rows || []).map(r => r && r[1]).filter(n => n > 0);
    if (v.length < 4) return '';
    const n = Math.min(BARS, v.length), means = Array.from({ length: n }, (_, i) => {
      const part = v.slice(Math.floor((i * v.length) / n), Math.max(Math.floor(((i + 1) * v.length) / n), Math.floor((i * v.length) / n) + 1));
      return part.reduce((a, b) => a + b, 0) / part.length;
    });
    const lo = Math.min(...means), hi = Math.max(...means), span = Math.max(SPAN, hi - lo), mid = (lo + hi) / 2;
    return path(means.map((y, i) => [PAD + (i / (n - 1)) * (W - 2 * PAD), H / 2 - ((y - mid) / span) * (H - 2.6 * PAD)]));
  }

  /* El dibujo de una actividad guardada (TracksStore). Se calcula una vez por actividad: al cambiarla es otro objeto. */
  const memo = new WeakMap();
  const dot = (cls, [x, y]) => `<circle class="${cls}" cx="${num(x)}" cy="${num(y)}" r="3"/>`;
  function draw(track) {
    const r = route(Gpx.unpack(track.points)), svg = inside => `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${inside}</svg>`;
    if (r) return svg(`<path class="rn-line" d="${r.d}"/>${dot('run-start', r.start)}${dot('run-end', r.end)}`);
    const d = pulse(TrackPack.unpack(track.series && track.series.hr));
    return d ? svg(`<path class="rn-hr" d="${d}"/>`) : ICON[track.type] || ICON.run;
  }
  function html(track) {
    if (!track) return ICON.run;
    if (!memo.has(track)) memo.set(track, draw(track));
    return memo.get(track);
  }

  return Object.freeze({ W, H, route, pulse, html });
});
