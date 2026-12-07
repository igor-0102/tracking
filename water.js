/* Tracking · C68 · agua del día: objetivo en vasos, recorte del registro y racha. Lógica pura con tests.
   El registro es S.waterLog = { 'AAAA-MM-DD': vasos }. Un vaso = 250 ml. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.Water = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  const { addDays } = IsoDate;
  const GLASS_ML = 250;
  const KEEP_DAYS = 90;
  const DEFAULT_GLASSES = 8;
  const MAX_GLASSES = 30;

  /* Objetivo: 35 ml por kg de peso, redondeado a vasos. Sin peso (o peso imposible): 8 vasos. */
  function goal(kg) {
    const w = Number(kg);
    if (!(w >= 25 && w <= 400)) return DEFAULT_GLASSES;
    return Math.max(1, Math.round((w * 35) / GLASS_ML));
  }

  /* Suma (o resta) vasos a un día; nunca baja de 0 ni pasa de 30. Devuelve un registro nuevo recortado. */
  function add(log, date, delta, today) {
    const out = { ...(log || {}) };
    const n = Math.min(MAX_GLASSES, Math.max(0, (Number(out[date]) || 0) + delta));
    if (n) out[date] = n; else delete out[date];
    return trim(out, today || date);
  }

  /* Solo los últimos 90 días (contando hoy). */
  function trim(log, today) {
    const from = addDays(today, -(KEEP_DAYS - 1)), out = {};
    for (const [d, n] of Object.entries(log || {})) if (d >= from && d <= today && Number(n) > 0) out[d] = Number(n);
    return out;
  }

  /* Días seguidos llegando al objetivo hasta hoy (si hoy aún no, cuenta hasta ayer). */
  function streak(log, today, target) {
    const t = Math.max(1, target || DEFAULT_GLASSES), l = log || {};
    let day = (l[today] || 0) >= t ? today : addDays(today, -1), n = 0;
    while ((l[day] || 0) >= t) { n++; day = addDays(day, -1); }
    return n;
  }

  // 6 vasos → «1,5 l».
  const liters = glasses => `${String(Math.round((glasses * GLASS_ML) / 100) / 10).replace('.', ',')} l`;

  return { GLASS_ML, KEEP_DAYS, goal, add, trim, streak, liters };
});
