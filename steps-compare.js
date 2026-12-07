/* Tracking · C48 y C49 · comparar pasos: esta semana contra la anterior y «a esta hora sueles llevar…».
   Lógica pura con tests. Semanas de lunes a domingo; el registro es S.stepsLog = { 'AAAA-MM-DD': pasos }. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StepsCompare = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
  const dow = date => (new Date(`${date}T12:00:00`).getDay() + 6) % 7;       // 0 = lunes … 6 = domingo
  const monday = date => addDays(date, -dow(date));
  const count = (log, date) => Math.max(0, Math.round(Number((log || {})[date]) || 0));
  const LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  /* C48 · De lunes a hoy contra los mismos días de la semana pasada. Los días que aún no han llegado van a null
     (no cuentan); los que ya pasaron sin datos cuentan como 0. pct (de lunes a ayer) null el lunes o si la semana
     pasada no tiene pasos esos días. */
  function week(log, today) {
    const mon = monday(today), upto = dow(today);
    const days = LABELS.map((label, i) => {
      const date = addDays(mon, i), prevDate = addDays(mon, i - 7);
      return { label, date, cur: i <= upto ? count(log, date) : null, prev: count(log, prevDate), past: i <= upto };
    });
    const sum = (key, n) => days.slice(0, n).reduce((a, d) => a + d[key], 0);
    const cur = sum('cur', upto + 1), prev = sum('prev', upto + 1);
    // El % compara solo días completos (de lunes a ayer): hoy va a medias. El lunes aún no hay %.
    const doneCur = sum('cur', upto), donePrev = sum('prev', upto);
    return { from: mon, days, cur, prev, diff: cur - prev, done: upto, pct: upto && donePrev ? Math.round(((doneCur - donePrev) / donePrev) * 100) : null };
  }

  const upTo = (hours, hour) => (hours || []).slice(0, Math.max(0, Math.min(23, hour)) + 1).reduce((a, n) => a + Math.max(0, Number(n) || 0), 0);

  /* C49 · Media de lo que llevabas a esta hora en los días anteriores (solo días con pasos ese día).
     past: [[24 números], …] · now: pasos de hoy hasta ahora. null si no hay días con datos. */
  function pace(past, hour, now) {
    const valid = (past || []).filter(h => Array.isArray(h) && h.some(n => Number(n) > 0));
    if (!valid.length) return null;
    const usual = Math.round(valid.reduce((a, h) => a + upTo(h, hour), 0) / valid.length);
    const n = Math.max(0, Math.round(Number(now) || 0));
    return { usual, now: n, diff: n - usual, days: valid.length };
  }

  return { week, pace, monday, addDays, dow, upTo };
});
