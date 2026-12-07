/* Tracking · C70 · resumen de la semana de dieta (de lunes a hoy). Lógica pura con tests.
   log = Dt.log = { 'AAAA-MM-DD': { ok: true|false, extra: kcal } }. weeklyKg = Nutri.weeklyChangeKg(dieta, gasto). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.DietWeek = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  const { addDays, monday } = IsoDate;
  const KCAL_PER_KG = 7700;

  /* Días marcados de lunes a hoy, cuántos cumplidos, kcal extra y cambio de peso previsto en esos días:
     cada día marcado aporta lo de la dieta (weeklyKg ÷ 7) y los días ✗ además sus kcal extra (÷ 7700). */
  function summary(log, today, weeklyKg) {
    const from = monday(today), l = log || {};
    let marked = 0, ok = 0, extra = 0;
    for (let d = from; d <= today; d = addDays(d, 1)) {
      const e = l[d];
      if (!e) continue;
      marked++;
      if (e.ok) ok++; else extra += Number(e.extra) || 0;
    }
    const base = Number.isFinite(weeklyKg) ? (weeklyKg / 7) * marked : null;
    const kg = marked && base != null ? Math.round((base + extra / KCAL_PER_KG) * 10) / 10 : null;
    return { from, marked, ok, extra: Math.round(extra), kg };
  }

  return { summary };
});
