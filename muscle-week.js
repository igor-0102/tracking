/* Tracking · C73 · series efectivas por grupo muscular esta semana (de lunes a hoy) y media de las 4 anteriores.
   Usa GymCalc.setsByMuscle (los calentamientos no cuentan). Lógica pura con tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gymcalc.js'));
  else root.MuscleWeek = factory(root.GymCalc);
})(typeof self !== 'undefined' ? self : globalThis, function (GymCalc) {
  'use strict';

  const DAY = 86400000, LOW = 10, HIGH = 20;

  /* workouts: [{ start, exercises: [{ exId, sets }] }] · weekStart: lunes 00:00 (ms) · muscleOf: exId → grupo.
     { cur: { grupo: series }, avg: { grupo: media semanal de las 4 semanas anteriores } }. */
  function split(workouts, weekStart, muscleOf) {
    const from = weekStart - 28 * DAY, cur = [], past = [];
    for (const w of workouts || []) {
      if (!w || w.start < from) continue;
      const list = w.start >= weekStart ? cur : past;
      for (const e of w.exercises || []) list.push({ muscle: muscleOf(e.exId), sets: e.sets });
    }
    const c = GymCalc.setsByMuscle(cur), p = GymCalc.setsByMuscle(past), avg = {};
    for (const [m, n] of Object.entries(p)) avg[m] = Math.round((n / 4) * 10) / 10;
    return { cur: c, avg };
  }

  return { split, LOW, HIGH };
});
