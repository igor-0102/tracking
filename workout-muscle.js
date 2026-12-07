/* Tracking · v3.7.0 · grupo muscular principal de cada entreno y de cada día, para pintar el calendario de entrenos
   con círculos de colores (un color por grupo). Lógica pura con tests.
   muscleOf(exId) → grupo del ejercicio ('Pecho', 'Espalda'…); dateOf(ms) → 'AAAA-MM-DD'. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorkoutMuscle = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /* Series de trabajo (sin calentamiento) por grupo: { Pecho: 9, Tríceps: 6 }. */
  function setsByMuscle(workouts, muscleOf) {
    const out = {};
    for (const w of workouts || []) for (const e of (w && w.exercises) || []) {
      const n = (e.sets || []).filter(s => s && s.type !== 'warmup').length;
      if (!n) continue;
      const m = muscleOf(e.exId) || 'Otro';
      out[m] = (out[m] || 0) + n;
    }
    return out;
  }

  /* Grupo con más series; empate → el que aparece antes. Sin series → 'Otro'. */
  function main(workouts, muscleOf) {
    let best = 'Otro', top = 0;
    for (const [m, n] of Object.entries(setsByMuscle(workouts, muscleOf))) if (n > top) { best = m; top = n; }
    return best;
  }

  /* Map fecha → { muscle, count, muscles: [grupos ordenados de más a menos series] }. */
  function byDay(workouts, muscleOf, dateOf) {
    const days = new Map();
    for (const w of workouts || []) {
      if (!w || !Number.isFinite(w.start)) continue;
      const d = dateOf(w.start);
      if (!days.has(d)) days.set(d, []);
      days.get(d).push(w);
    }
    const out = new Map();
    for (const [d, ws] of days) {
      const sets = setsByMuscle(ws, muscleOf);
      out.set(d, { muscle: main(ws, muscleOf), count: ws.length, muscles: Object.keys(sets).sort((a, b) => sets[b] - sets[a]) });
    }
    return out;
  }

  /* Grupos que salen en un mes (prefijo 'AAAA-MM'), para la leyenda, de más días a menos. */
  function legend(days, prefix) {
    const n = {};
    for (const [d, v] of days) if (d.startsWith(prefix)) n[v.muscle] = (n[v.muscle] || 0) + 1;
    return Object.keys(n).sort((a, b) => n[b] - n[a]).map(m => ({ muscle: m, days: n[m] }));
  }

  return { setsByMuscle, main, byDay, legend };
});
