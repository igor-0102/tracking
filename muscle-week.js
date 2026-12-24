/* Tracking · C73 · series por grupo muscular esta semana (de lunes a hoy) y la media de las 4 anteriores, para ver si haces
   más o menos que de costumbre. Desde la v3.19.0 cuenta como el resto de «Tus músculos» (muscle-map.js) y no propone ninguna
   cantidad. Lógica pura con tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MuscleWeek = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DAY = 86400000, WEEKS = 4;

  /* workouts: [{ start, exercises }] · weekStart: lunes 00:00 (ms) · count: lista de entrenos → { grupo: series }.
     → { cur: { grupo: series }, avg: { grupo: media semanal de las 4 semanas anteriores } }. */
  function split(workouts, weekStart, count) {
    const list = (workouts || []).filter(w => w && w.start >= weekStart - WEEKS * 7 * DAY), avg = {};
    for (const [group, n] of Object.entries(count(list.filter(w => w.start < weekStart)))) avg[group] = Math.round((n / WEEKS) * 10) / 10;
    return { cur: count(list.filter(w => w.start >= weekStart)), avg };
  }

  return { split };
});
