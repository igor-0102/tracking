/* Tracking · C76–C77 · grasa corporal estimada con la cinta métrica (fórmula de la Marina de EE. UU.) y
   cintura ÷ estatura. Lógica pura con tests. Medidas en cm; sexo 'h' (hombre) o 'm' (mujer), como S.sex. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BodyFat = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const ok = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
  const log10 = Math.log10;

  /* % de grasa con un decimal, o null si faltan datos o salen valores imposibles. */
  function navy({ sex, cm, waist, neck, hip }) {
    if (!ok(cm, 100, 250) || !ok(waist, 40, 250) || !ok(neck, 20, 80)) return null;
    let pct;
    if (sex === 'h') {
      if (waist - neck <= 0) return null;
      pct = 495 / (1.0324 - 0.19077 * log10(waist - neck) + 0.15456 * log10(cm)) - 450;
    } else if (sex === 'm') {
      if (!ok(hip, 50, 250) || waist + hip - neck <= 0) return null;
      pct = 495 / (1.29579 - 0.35004 * log10(waist + hip - neck) + 0.221 * log10(cm)) - 450;
    } else return null;
    return ok(pct, 2, 70) ? Math.round(pct * 10) / 10 : null;
  }

  /* Cintura ÷ estatura con dos decimales, o null. */
  const ratio = (waist, cm) => (ok(waist, 40, 250) && ok(cm, 100, 250) ? Math.round((waist / cm) * 100) / 100 : null);

  /* Evolución: para cada día con medidas, la última cintura, cuello y cadera conocidas hasta ese día.
     measures: [{ date, v: { cintura, cuello, cadera } }] ordenadas por fecha. Solo los días que cambian algo. */
  function history(measures, { sex, cm }) {
    const last = {}, out = [];
    for (const m of measures || []) {
      for (const k of ['cintura', 'cuello', 'cadera']) if (m.v && m.v[k] > 0) last[k] = m.v[k];
      const pct = navy({ sex, cm, waist: last.cintura, neck: last.cuello, hip: last.cadera });
      const r = ratio(last.cintura, cm);
      if (pct != null || r != null) out.push({ date: m.date, pct, ratio: r });
    }
    return out;
  }

  return { navy, ratio, history };
});
