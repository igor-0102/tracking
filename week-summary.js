/* Tracking · C53 · resumen de la semana anterior en Inicio (solo los lunes). Lógica pura con tests.
   Se cierra con ✕ hasta el lunes siguiente: S.weekSummaryClosed = 'AAAA-MM-DD' del lunes en que se cerró.
   Entrada: { log, goal, today, workouts: [{ date, exercises: [{ exId, sets: [{ type, kg, reps }] }] }],
   weights: [{ date, trend }] } (trend = media de 7 días ya calculada). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'), require('./gymcalc.js'));
  else root.WeekSummary = factory(root.IsoDate, root.GymCalc);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate, GymCalc) {
  'use strict';

  const { addDays, dow, monday } = IsoDate;

  const isMonday = date => dow(date) === 0;
  const { e1rm } = GymCalc;

  /* ¿Se enseña hoy? Solo los lunes y si no se cerró ya este lunes. */
  const show = (today, closed) => isMonday(today) && closed !== today;

  /* Media de 7 días del último peso hasta `date` (incluido), o null. */
  function trendAt(weights, date) {
    let t = null;
    for (const w of weights || []) if (w.date <= date) t = w.trend; else break;
    return t;
  }

  function stepsPart(log, goal, from, to) {
    let total = 0, days = 0, goalDays = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const n = Number((log || {})[d]) || 0;
      if (n > 0) { total += n; days++; }
      if (n >= goal) goalDays++;
    }
    return { total, avg: days ? Math.round(total / days) : 0, days, goalDays };
  }

  /* Mejor marca: el ejercicio cuyo 1RM estimado de la semana más supera su mejor de antes. */
  function bestMark(workouts, from, to) {
    const before = new Map(), inWeek = new Map();
    for (const w of workouts || []) {
      if (w.date > to) continue;
      const map = w.date < from ? before : inWeek;
      for (const ex of w.exercises || []) for (const s of ex.sets || []) {
        if (s.type === 'warmup' || !(s.kg > 0) || !(s.reps > 0)) continue;
        const v = e1rm(s.kg, s.reps), cur = map.get(ex.exId);
        if (!cur || v > cur.v) map.set(ex.exId, { v, kg: s.kg, reps: s.reps });
      }
    }
    let best = null;
    for (const [exId, s] of inWeek) {
      const old = before.get(exId);
      if (!old || s.v <= old.v) continue;
      const gain = Math.round((s.v - old.v) * 10) / 10;
      if (!best || gain > best.gain) best = { exId, kg: s.kg, reps: s.reps, gain };
    }
    return best;
  }

  function build({ log, goal, today, workouts, weights }) {
    const to = addDays(monday(today), -1), from = addDays(to, -6);
    const ws = (workouts || []).filter(w => w.date >= from && w.date <= to);
    const t1 = trendAt(weights, to), t0 = trendAt(weights, addDays(from, -1));
    return { from, to, steps: stepsPart(log, goal, from, to), workouts: ws.length,
      weight: t1 != null && t0 != null ? Math.round((t1 - t0) * 10) / 10 : null, best: bestMark(workouts, from, to) };
  }

  return { show, build, trendAt, bestMark };
});
