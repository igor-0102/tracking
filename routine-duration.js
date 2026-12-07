/* Tracking · C72 · duración estimada de una rutina: media de las 3 últimas veces que la hiciste.
   Entrenos de más de 4 h (se olvidó «Terminar») o de menos de 1 min no cuentan. Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RoutineDuration = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const MIN = 60000, MAX = 4 * 3600000, LAST = 3;

  /* Minutos estimados (redondeados a 5) o null si no hay veces válidas. workouts: [{ routineId, start, end }]. */
  function estimate(workouts, routineId) {
    const ok = (workouts || []).filter(w => w && w.routineId === routineId && w.end - w.start >= MIN && w.end - w.start <= MAX)
      .sort((a, b) => b.start - a.start).slice(0, LAST);
    if (!ok.length) return null;
    const avg = ok.reduce((a, w) => a + (w.end - w.start), 0) / ok.length / MIN;
    return Math.max(5, Math.round(avg / 5) * 5);
  }

  // 55 → «≈ 55 min»; 95 → «≈ 1 h 35 min».
  const text = min => (min == null ? '' : min < 60 ? `≈ ${min} min` : `≈ ${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);

  return { estimate, text };
});
