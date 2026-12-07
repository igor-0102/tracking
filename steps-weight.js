/* Tracking · C54 · pasos y peso por semanas (últimos 3 meses). Lógica pura con tests.
   Semanas de lunes a domingo. weights: [{ date, kg }] ordenados por fecha. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StepsWeight = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
  const monday = date => addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7));
  const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const r1 = v => Math.round(v * 10) / 10;

  /* Una fila por semana (de la más antigua a la actual): pasos medios (días con datos), peso medio y su cambio
     respecto a la semana anterior (null si falta alguno de los dos pesos). */
  function weeks(log, weights, today, n = 13) {
    const first = addDays(monday(today), -7 * (n - 1)), rows = [];
    for (let i = 0; i < n; i++) {
      const from = addDays(first, 7 * i), to = addDays(from, 6), st = [];
      for (let d = from; d <= to; d = addDays(d, 1)) { const c = Number((log || {})[d]) || 0; if (c > 0) st.push(c); }
      const kg = mean((weights || []).filter(w => w.date >= from && w.date <= to).map(w => w.kg));
      const prev = rows[i - 1];
      rows.push({ from, steps: st.length ? Math.round(mean(st)) : null, kg: kg == null ? null : r1(kg),
        change: kg != null && prev && prev.kg != null ? r1(kg - prev.kg) : null });
    }
    return rows;
  }

  /* Conclusión solo con 8 semanas o más con pasos y cambio de peso: cambio medio en las semanas de más de
     `limit` pasos de media y en las demás. null si no hay bastante. */
  function insight(rows, limit = 9000) {
    const ok = rows.filter(r => r.steps != null && r.change != null);
    if (ok.length < 8) return null;
    const hi = ok.filter(r => r.steps > limit), lo = ok.filter(r => r.steps <= limit);
    if (!hi.length) return null;
    return { limit, weeks: ok.length, hiWeeks: hi.length, hi: r1(mean(hi.map(r => r.change))), lo: lo.length ? r1(mean(lo.map(r => r.change))) : null };
  }

  return { weeks, insight, monday };
});
