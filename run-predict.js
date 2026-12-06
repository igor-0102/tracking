/* Tracking · predicción de marcas y ritmos de entrenamiento (C36). Lógica pura, sin interfaz.
   Una actividad es { id, date: 'AAAA-MM-DD', type, efforts: [{ label, ms }] } (como en RunStats). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RunPredict = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DIST = { '1 km': 1000, '5 km': 5000, '10 km': 10000, 'Media maratón': 21097.5, 'Maratón': 42195 };
  const TARGETS = ['5 km', '10 km', 'Media maratón', 'Maratón'];
  const EXP = 1.06, DAY = 864e5, WINDOW_DAYS = 90;
  const riegel = (ms, from, to) => ms * Math.pow(to / from, EXP);

  /* Mejores marcas de los últimos 90 días (una por distancia), solo del tipo pedido. */
  function recentBests(acts, today, type = 'run') {
    const limit = Date.parse(`${today}T00:00:00Z`) - WINDOW_DAYS * DAY, best = new Map();
    for (const a of acts || []) {
      if (!a || a.type !== type || !/^\d{4}-\d{2}-\d{2}$/.test(a.date) || Date.parse(`${a.date}T00:00:00Z`) < limit || a.date > today) continue;
      for (const e of a.efforts || []) {
        if (!DIST[e.label] || !(e.ms > 0)) continue;
        const cur = best.get(e.label);
        if (!cur || e.ms < cur.ms) best.set(e.label, { label: e.label, ms: e.ms, date: a.date, m: DIST[e.label] });
      }
    }
    return [...best.values()];
  }

  /* Tiempo estimado en 5 km, 10 km, media y maratón con la fórmula de Riegel.
     Se usa la marca de distancia más parecida a la que se estima (en proporción); a igualdad, la más rápida. */
  function predict(acts, today, type = 'run') {
    const bests = recentBests(acts, today, type);
    if (!bests.length) return [];
    return TARGETS.map(label => {
      const to = DIST[label];
      const src = bests.slice().sort((a, b) => Math.abs(Math.log(to / a.m)) - Math.abs(Math.log(to / b.m)) || riegel(a.ms, a.m, to) - riegel(b.ms, b.m, to))[0];
      const ms = Math.round(riegel(src.ms, src.m, to));
      return { label, ms, paceSecPerKm: Math.round(ms / 1000 / (to / 1000)), from: src, exact: src.label === label };
    });
  }

  /* Ritmos orientativos (s/km) a partir del ritmo estimado en 5 km: [más rápido, más lento]. */
  function trainingPaces(pace5k) {
    if (!(pace5k > 0)) return null;
    const r = (a, b) => [Math.round(pace5k * a), Math.round(pace5k * b)];
    return { easy: r(1.22, 1.35), tempo: r(1.07, 1.11), intervals: r(0.97, 1.01) };
  }

  return { DIST, TARGETS, recentBests, predict, trainingPaces, riegel };
});
