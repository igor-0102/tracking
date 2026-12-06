/* Tracking · récords de un ejercicio con su historia (C32). Lógica pura, sin interfaz.
   Una sesión es { date (ms), sets: [{ type, kg, reps }] }. Los calentamientos no cuentan. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseRecords = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const e1rm = (kg, reps) => (!kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));
  const round1 = v => Math.round(v * 10) / 10;
  const loaded = sets => (sets || []).filter(s => s && s.type !== 'warmup' && s.kg > 0 && s.reps > 0);
  const byDate = sessions => [...(sessions || [])].sort((a, b) => a.date - b.date);

  /* Mejor peso con al menos N repeticiones (N = 1…max). Empates: la fecha más antigua. */
  function repBests(sessions, max = 12) {
    const best = Array.from({ length: max }, (_, i) => ({ reps: i + 1, kg: 0, date: null }));
    for (const ss of sessions || []) for (const s of loaded(ss.sets)) {
      for (let n = 1; n <= Math.min(s.reps, max); n++) {
        const b = best[n - 1];
        if (s.kg > b.kg || (s.kg === b.kg && ss.date < b.date)) { b.kg = s.kg; b.date = ss.date; }
      }
    }
    return best.map(b => (b.date == null ? { reps: b.reps, kg: null, date: null } : b));
  }

  /* Cada vez que se batió el 1RM estimado o el peso máximo, de la más antigua a la más reciente.
     La primera sesión con carga es la «primera marca» (gain null). */
  function timeline(sessions) {
    const out = [];
    let bestE1 = 0, bestKg = 0;
    for (const ss of byDate(sessions)) {
      const sets = loaded(ss.sets);
      if (!sets.length) continue;
      const e1 = round1(Math.max(...sets.map(s => e1rm(s.kg, s.reps))));
      const kg = Math.max(...sets.map(s => s.kg));
      const first = !bestE1;
      if (e1 > bestE1) out.push({ date: ss.date, kind: 'e1rm', value: e1, gain: first ? null : round1(e1 - bestE1) });
      if (kg > bestKg) out.push({ date: ss.date, kind: 'kg', value: kg, gain: first ? null : round1(kg - bestKg) });
      bestE1 = Math.max(bestE1, e1); bestKg = Math.max(bestKg, kg);
    }
    return out;
  }

  return { e1rm, repBests, timeline };
});
