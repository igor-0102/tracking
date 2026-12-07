/* Tracking · tendencia del peso (C83, antes dentro de app.js) y «Tu semana de peso» (C79). Lógica pura con tests.
   Días como índices (días desde 1970-01-01, isoToIdx). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WeightTrend = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /* Ritmo de las últimas 4 semanas: recta ajustada a los pesos de los 28 días hasta el último.
     Hacen falta 4 pesos que abarquen al menos 10 días. { perWeek, slope (kg/día), current, last } o null. */
  function pace(idx, kgs) {
    const n = (idx || []).length;
    if (!n) return null;
    const last = idx[n - 1], from = last - 28, xs = [], ys = [];
    for (let i = 0; i < n; i++) if (idx[i] > from) { xs.push(idx[i]); ys.push(kgs[i]); }
    if (xs.length < 4 || xs[xs.length - 1] - xs[0] < 10) return null;
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    let num = 0, den = 0;
    for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
    const slope = num / den;
    return { perWeek: slope * 7, slope, current: my + slope * (last - mx), last };
  }

  /* Cuándo se llegaría al objetivo g. left = media actual − objetivo; startGap = primer peso − objetivo.
     { kind: 'reached' | 'wait' | 'far' | 'date' | 'stable' | 'away', idx (para 'date') }. */
  function projection(p, g, left, startGap) {
    if (Math.abs(left) < 0.1 || (startGap > 0 && left <= 0) || (startGap < 0 && left >= 0)) return { kind: 'reached' };
    if (!p) return { kind: 'wait' };
    const toward = (g - p.current) / p.slope;
    if (p.slope !== 0 && toward > 0 && Math.abs(p.perWeek) >= 0.02) {
      if (toward > 3 * 365) return { kind: 'far' };
      return { kind: 'date', idx: Math.round(p.last + toward) };
    }
    return { kind: Math.abs(p.perWeek) < 0.05 ? 'stable' : 'away' };
  }

  /* C79 · Media de esta semana (de lunes a hoy) contra la de la anterior (de lunes a domingo).
     Una semana con menos de 3 pesos no cuenta. weekday(idx): 0 = domingo … 6 = sábado (como en app.js).
     { cur, prev, diff, n } (medias con 2 decimales, diff con 1) o null si alguna semana no cuenta. */
  function week(idx, kgs, todayIdx, weekday) {
    const mon = todayIdx - ((weekday(todayIdx) + 6) % 7), pmon = mon - 7;
    const cur = [], prev = [];
    (idx || []).forEach((x, i) => { if (x >= mon && x <= todayIdx) cur.push(kgs[i]); else if (x >= pmon && x < mon) prev.push(kgs[i]); });
    if (cur.length < 3 || prev.length < 3) return null;
    const avg = l => l.reduce((a, b) => a + b, 0) / l.length;
    const c = avg(cur), p = avg(prev);
    return { cur: Math.round(c * 100) / 100, prev: Math.round(p * 100) / 100, diff: Math.round((c - p) * 10) / 10, n: cur.length };
  }

  return { pace, projection, week };
});
